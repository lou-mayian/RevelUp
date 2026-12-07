-- RevelUp update 11: Live Wall
-- Ticket holders post funny photos to an event's big screen. Each photo shows for 5 minutes,
-- then it is deleted for good (database row AND the stored file) by the live-cleanup job.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('live', 'live', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

create table if not exists public.live_posts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  path text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '5 minutes',
  removed boolean not null default false
);
create index if not exists live_posts_event on public.live_posts(event_id, created_at);
alter table public.live_posts enable row level security;
drop policy if exists "live posts read" on public.live_posts;
create policy "live posts read" on public.live_posts for select to authenticated
  using (not removed and expires_at > now() and (user_id = auth.uid() or public.can_checkin(event_id)));
grant select on public.live_posts to authenticated;

create table if not exists public.live_reactions (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('😂','❤️','🔥','👏','🎄')),
  created_at timestamptz not null default now()
);
create index if not exists live_reactions_event on public.live_reactions(event_id, created_at);
alter table public.live_reactions enable row level security;
drop policy if exists "live reactions read" on public.live_reactions;
create policy "live reactions read" on public.live_reactions for select to authenticated
  using (created_at > now() - interval '2 minutes' and public.can_checkin(event_id));
grant select on public.live_reactions to authenticated;

-- may this person post to this event's wall right now?
create or replace function public.live_can_post(ev uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare e public.events; s timestamptz; f timestamptz;
begin
  if auth.uid() is null then return false; end if;
  if public.can_checkin(ev) then return true; end if;   -- host, co-hosts and admin: any time (for testing)
  select * into e from public.events where id = ev;
  if not found or e.status <> 'live' then return false; end if;
  if not exists (select 1 from public.tickets t where t.event_id = ev and t.user_id = auth.uid() and t.status = 'active') then return false; end if;
  s := (e.date + e.start_time) at time zone 'Australia/Sydney';
  f := case when e.end_time is null then s + interval '6 hours'
            else (e.date + e.end_time) at time zone 'Australia/Sydney' end;
  if f < s then f := f + interval '1 day'; end if;
  return now() between s - interval '1 hour' and f + interval '3 hours';
end $$;

create or replace function public.live_post(ev uuid, file_path text)
returns uuid language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if not public.live_can_post(ev) then raise exception 'The Live Wall is open to ticket holders during the event'; end if;
  if split_part(file_path, '/', 1) <> auth.uid()::text then raise exception 'Upload your own photo'; end if;
  if exists (select 1 from public.live_posts p where p.user_id = auth.uid() and p.created_at > now() - interval '15 seconds') then
    raise exception 'Nice one! Wait a few seconds before posting again';
  end if;
  insert into public.live_posts (event_id, user_id, path) values (ev, auth.uid(), file_path) returning id into pid;
  return pid;
end $$;

create or replace function public.live_react(ev uuid, e text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.live_can_post(ev) then raise exception 'Reactions are open to ticket holders during the event'; end if;
  if (select count(*) from public.live_reactions r where r.user_id = auth.uid() and r.created_at > now() - interval '5 seconds') >= 5 then return; end if;
  insert into public.live_reactions (event_id, user_id, emoji) values (ev, auth.uid(), e);
end $$;

create or replace function public.live_remove(pid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare ev uuid;
begin
  select event_id into ev from public.live_posts where id = pid;
  if ev is null then return; end if;
  if not (public.can_checkin(ev) or exists (select 1 from public.live_posts where id = pid and user_id = auth.uid())) then
    raise exception 'Only the host or a co-host can remove photos';
  end if;
  update public.live_posts set removed = true, expires_at = now() where id = pid;
  perform net.http_post(url := 'https://lexwhdsjrpzpklnxngnc.supabase.co/functions/v1/live-cleanup',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb);
end $$;

-- for the cleanup job only: files to delete (expired, removed, or uploaded but never posted)
create or replace function public.live_expired_paths()
returns setof text language sql stable security definer set search_path = public, storage as $$
  select path from public.live_posts where removed or expires_at <= now()
  union
  select o.name from storage.objects o
   where o.bucket_id = 'live' and o.created_at < now() - interval '10 minutes'
     and not exists (select 1 from public.live_posts p where p.path = o.name);
$$;
create or replace function public.live_purge(paths text[])
returns void language sql security definer set search_path = public as $$
  delete from public.live_posts where path = any(paths);
  delete from public.live_reactions where created_at < now() - interval '10 minutes';
$$;

revoke execute on function public.live_can_post(uuid), public.live_post(uuid, text), public.live_react(uuid, text),
  public.live_remove(uuid), public.live_expired_paths(), public.live_purge(text[]) from public, anon, authenticated;
grant execute on function public.live_can_post(uuid), public.live_post(uuid, text), public.live_react(uuid, text),
  public.live_remove(uuid) to authenticated;
grant execute on function public.live_expired_paths(), public.live_purge(text[]) to service_role;

-- storage rules for the 'live' bucket
drop policy if exists "live upload own" on storage.objects;
create policy "live upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'live' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "live read" on storage.objects;
create policy "live read" on storage.objects for select to authenticated
  using (bucket_id = 'live' and exists (select 1 from public.live_posts p where p.path = storage.objects.name
         and not p.removed and p.expires_at > now() and (p.user_id = auth.uid() or public.can_checkin(p.event_id))));

-- clean up every minute
select cron.unschedule(jobid) from cron.job where jobname = 'revelup-live-cleanup';
select cron.schedule('revelup-live-cleanup', '* * * * *', $$
  select net.http_post(url := 'https://lexwhdsjrpzpklnxngnc.supabase.co/functions/v1/live-cleanup',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb);
$$);
