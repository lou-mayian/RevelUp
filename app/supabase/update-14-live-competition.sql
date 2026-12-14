-- RevelUp update 14: Live Wall competition mode.
-- Off by default. The host switches it to Top 1 or Top 3 on the screen. Reactions then count for the photo
-- on the screen at that moment. The top photos are kept (hidden) until the host reveals the winners and ends
-- the competition; every other photo is still deleted after 5 minutes. Kept photos are deleted after 12 hours at most.

create table if not exists public.live_config (
  event_id uuid primary key references public.events(id) on delete cascade,
  competition boolean not null default false,
  top_n int not null default 3 check (top_n in (1, 3)),
  current_post uuid,
  updated_at timestamptz not null default now()
);
alter table public.live_config enable row level security;  -- no direct access; use the functions below

alter table public.live_reactions add column if not exists post_id uuid references public.live_posts(id) on delete cascade;
create index if not exists live_reactions_post on public.live_reactions(post_id);

create or replace function public.live_config_get(ev uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.live_can_post(ev) then
    coalesce((select jsonb_build_object('competition', competition, 'top_n', top_n) from public.live_config where event_id = ev),
             '{"competition":false,"top_n":3}'::jsonb)
  end;
$$;

create or replace function public.live_config_set(ev uuid, comp boolean, n int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_checkin(ev) then raise exception 'Only the host or a co-host can change the Live Wall'; end if;
  insert into public.live_config(event_id, competition, top_n) values (ev, comp, case when n = 1 then 1 else 3 end)
  on conflict (event_id) do update set competition = excluded.competition, top_n = excluded.top_n, updated_at = now();
end $$;

-- the screen tells the database which photo is showing, so reactions count for that photo
create or replace function public.live_showing(ev uuid, pid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_checkin(ev) then return; end if;
  insert into public.live_config(event_id, current_post) values (ev, pid)
  on conflict (event_id) do update set current_post = excluded.current_post;
end $$;

create or replace function public.live_react(ev uuid, e text)
returns void language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if not public.live_can_post(ev) then raise exception 'Reactions are open to ticket holders during the event'; end if;
  if (select count(*) from public.live_reactions r where r.user_id = auth.uid() and r.created_at > now() - interval '5 seconds') >= 5 then return; end if;
  select c.current_post into pid from public.live_config c
   join public.live_posts p on p.id = c.current_post and not p.removed and p.expires_at > now()
   where c.event_id = ev;
  insert into public.live_reactions (event_id, user_id, emoji, post_id) values (ev, auth.uid(), e, pid);
end $$;

-- photos kept for the competition: the top N by reactions (one vote per person per photo counts once per emoji tap, max 5 per 5s)
create or replace function public.live_keep_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from (
    select p.id, row_number() over (partition by p.event_id order by count(r.id) desc, p.created_at) rn, c.top_n
      from public.live_posts p
      join public.live_config c on c.event_id = p.event_id and c.competition
      left join public.live_reactions r on r.post_id = p.id
     where not p.removed and p.created_at > now() - interval '12 hours'
     group by p.id, p.event_id, p.created_at, c.top_n
  ) x where rn <= top_n;
$$;

create or replace function public.live_winners(ev uuid)
returns table(id uuid, path text, score bigint, name text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare n int;
begin
  if not public.can_checkin(ev) then raise exception 'Only the host or a co-host can reveal winners'; end if;
  select top_n into n from public.live_config where event_id = ev;
  return query
    select p.id, p.path, count(r.id) score, case when p.show_name then pr.name else null end, p.created_at
      from public.live_posts p
      left join public.live_reactions r on r.post_id = p.id
      left join public.profiles pr on pr.id = p.user_id
     where p.event_id = ev and not p.removed and p.created_at > now() - interval '12 hours'
     group by p.id, p.path, p.show_name, pr.name, p.created_at
     order by count(r.id) desc, p.created_at
     limit coalesce(n, 3);
end $$;

-- end the competition: everything already off the screen is deleted at the next cleanup (within a minute)
create or replace function public.live_end(ev uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_checkin(ev) then raise exception 'Only the host or a co-host can end the competition'; end if;
  update public.live_config set competition = false, updated_at = now() where event_id = ev;
  perform net.http_post(url := 'https://lexwhdsjrpzpklnxngnc.supabase.co/functions/v1/live-cleanup',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb);
end $$;

create or replace function public.live_expired_paths()
returns setof text language sql stable security definer set search_path = public, storage as $$
  select path from public.live_posts p
   where (p.removed or p.expires_at <= now())
     and (p.removed or p.id not in (select public.live_keep_ids()))
  union
  select o.name from storage.objects o
   where o.bucket_id = 'live' and o.created_at < now() - interval '10 minutes'
     and not exists (select 1 from public.live_posts p where p.path = o.name);
$$;
create or replace function public.live_purge(paths text[])
returns void language sql security definer set search_path = public as $$
  delete from public.live_posts where path = any(paths);
  delete from public.live_reactions where created_at < now() - interval '10 minutes' and post_id is null;
$$;

-- hosts may open kept (expired) photos for the reveal
drop policy if exists "live read" on storage.objects;
create policy "live read" on storage.objects for select to authenticated
  using (bucket_id = 'live' and exists (select 1 from public.live_posts p where p.path = storage.objects.name
         and not p.removed and ((p.expires_at > now() and (p.user_id = auth.uid() or public.can_checkin(p.event_id)))
                                or public.can_checkin(p.event_id))));

revoke execute on function public.live_config_get(uuid), public.live_config_set(uuid, boolean, int), public.live_showing(uuid, uuid),
  public.live_keep_ids(), public.live_winners(uuid), public.live_end(uuid) from public, anon, authenticated;
grant execute on function public.live_config_get(uuid), public.live_config_set(uuid, boolean, int), public.live_showing(uuid, uuid),
  public.live_winners(uuid), public.live_end(uuid) to authenticated;
grant execute on function public.live_keep_ids() to service_role;
