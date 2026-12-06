-- RevelUp update 9: connections made at events
-- How it works: you open "My connect code" (a QR that changes and expires after 15 minutes).
-- Showing it is your yes; the person who scans it says yes by tapping Connect. Then you're connected,
-- remembered with the event where you met.

-- short-lived personal connect codes
create table if not exists public.connect_codes (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
alter table public.connect_codes enable row level security;
revoke all on public.connect_codes from anon, authenticated;

create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references public.profiles(id) on delete cascade,  -- the smaller id of the pair
  b uuid not null references public.profiles(id) on delete cascade,  -- the larger id of the pair
  event_id uuid references public.events(id) on delete set null,
  place text not null default '' check (char_length(place) <= 80),
  created_at timestamptz not null default now(),
  check (a < b),
  unique (a, b)
);
alter table public.connections enable row level security;
drop policy if exists "connections read own" on public.connections;
create policy "connections read own" on public.connections for select to authenticated
  using (a = auth.uid() or b = auth.uid());
grant select on public.connections to authenticated;

-- what each person shares with people they're connected to (nothing by default)
create table if not exists public.contact_shares (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  whatsapp text not null default '' check (char_length(whatsapp) <= 30),
  instagram text not null default '' check (char_length(instagram) <= 40),
  linkedin text not null default '' check (char_length(linkedin) <= 120),
  updated_at timestamptz not null default now()
);
alter table public.contact_shares enable row level security;

create or replace function public.is_connected(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.connections c
    where (c.a = auth.uid() and c.b = other) or (c.b = auth.uid() and c.a = other));
$$;

drop policy if exists "shares read" on public.contact_shares;
create policy "shares read" on public.contact_shares for select to authenticated
  using (user_id = auth.uid() or public.is_connected(user_id));
drop policy if exists "shares write own" on public.contact_shares;
create policy "shares write own" on public.contact_shares for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "shares update own" on public.contact_shares;
create policy "shares update own" on public.contact_shares for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.contact_shares to authenticated;

-- my connect code: reuse it if it's fresh, otherwise make a new one
create or replace function public.my_connect_code()
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select x.code into c from public.connect_codes x where x.user_id = auth.uid() and x.created_at > now() - interval '10 minutes';
  if c is null then
    c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    insert into public.connect_codes (user_id, code, created_at) values (auth.uid(), c, now())
      on conflict (user_id) do update set code = excluded.code, created_at = excluded.created_at;
  end if;
  return c;
end $$;

-- who is this code? (so the scanner sees the name and photo before connecting)
create or replace function public.connect_preview(cd text)
returns table (user_id uuid, name text, avatar_path text, hue int, already boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  return query select p.id, coalesce(p.name, ''), p.avatar_path, p.hue, public.is_connected(p.id)
    from public.connect_codes x join public.profiles p on p.id = x.user_id
    where x.code = upper(trim(cd)) and x.created_at > now() - interval '15 minutes';
end $$;

-- connect with the owner of a code, at an event you're both part of (or a place you type)
create or replace function public.connect_with(cd text, ev uuid default null, where_text text default '')
returns text language plpgsql security definer set search_path = public as $$
declare other uuid; nm text; x uuid; y uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select c.user_id into other from public.connect_codes c where c.code = upper(trim(cd)) and c.created_at > now() - interval '15 minutes';
  if other is null then raise exception 'That code has expired. Ask them to open their code again.'; end if;
  if other = auth.uid() then raise exception 'That''s your own code'; end if;
  if ev is not null and not public.event_visible_to_me(ev) then ev := null; end if;
  x := least(auth.uid(), other); y := greatest(auth.uid(), other);
  insert into public.connections (a, b, event_id, place) values (x, y, ev, left(coalesce(where_text, ''), 80))
    on conflict (a, b) do nothing;
  select coalesce(nullif(p.name, ''), 'them') into nm from public.profiles p where p.id = other;
  return nm;
end $$;

-- my connections with names, photos, where we met and what they share
create or replace function public.my_connections()
returns table (id uuid, other uuid, name text, avatar_path text, hue int, event_id uuid, event_title text, event_date date,
               place text, created_at timestamptz, whatsapp text, instagram text, linkedin text)
language sql stable security definer set search_path = public as $$
  select c.id, o.id, coalesce(o.name, ''), o.avatar_path, o.hue, c.event_id, e.title, e.date, c.place, c.created_at,
         coalesce(s.whatsapp, ''), coalesce(s.instagram, ''), coalesce(s.linkedin, '')
  from public.connections c
  join public.profiles o on o.id = case when c.a = auth.uid() then c.b else c.a end
  left join public.events e on e.id = c.event_id
  left join public.contact_shares s on s.user_id = o.id
  where c.a = auth.uid() or c.b = auth.uid()
  order by c.created_at desc;
$$;

create or replace function public.remove_connection(cid uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.connections where id = cid and (a = auth.uid() or b = auth.uid());
$$;

-- people you're connected to can see your name and photo
create or replace function public.profile_visible(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select
    pid = auth.uid()
    or public.my_role() = 'admin'
    or public.is_connected(pid)
    or exists (
      select 1 from public.community_members a
      join public.community_members b on b.community_id = a.community_id
      where a.user_id = auth.uid() and b.user_id = pid)
    or exists (
      select 1 from public.events e
      where (e.host_id = pid
             or exists (select 1 from public.rsvps r where r.event_id = e.id and r.user_id = pid)
             or exists (select 1 from public.posts p where p.event_id = e.id and p.user_id = pid)
             or exists (select 1 from public.media m where m.event_id = e.id and m.user_id = pid)
             or exists (select 1 from public.event_cohosts c where c.event_id = e.id and c.user_id = pid))
        and (
          e.host_id = auth.uid()
          or (e.status = 'live' and e.vis = 'public')
          or (e.status = 'live' and e.vis = 'private' and e.community_id is null)
          or (e.status = 'live' and e.community_id is not null and public.is_member(e.community_id))
          or (e.community_id is not null and public.is_community_host(e.community_id))
          or (e.status = 'live' and e.vis = 'link' and (public.has_link_access(e.id) or public.is_cohost(e.id)))
        ));
$$;

-- points: +5 for each connection
drop function if exists public.my_points();
create or replace function public.my_points()
returns table (attended int, friends int, hosted_people int, connections int, attend_pts int, friend_pts int, host_pts int, connect_pts int, total int)
language sql stable security definer set search_path = public as $$
  with a as (
    select count(*)::int n, coalesce(sum(t.guests), 0)::int g
    from public.tickets t
    where t.user_id = auth.uid() and t.status = 'active' and t.checked_in_at is not null
  ), h as (
    select coalesce(sum(x.p), 0)::int ppl, coalesce(sum(least(100, x.p * 3)), 0)::int pts
    from (select t.event_id, sum(1 + t.guests) p
          from public.tickets t join public.events e on e.id = t.event_id
          where e.host_id = auth.uid() and t.user_id <> auth.uid()
            and t.status = 'active' and t.checked_in_at is not null
          group by t.event_id) x
  ), c as (
    select count(*)::int n from public.connections c where c.a = auth.uid() or c.b = auth.uid()
  )
  select a.n, a.g, h.ppl, c.n, a.n * 10, a.g * 5, h.pts, c.n * 5, a.n * 10 + a.g * 5 + h.pts + c.n * 5 from a, h, c;
$$;

revoke execute on function public.is_connected(uuid), public.my_connect_code(), public.connect_preview(text),
  public.connect_with(text, uuid, text), public.my_connections(), public.remove_connection(uuid), public.my_points() from public, anon;
grant execute on function public.is_connected(uuid), public.my_connect_code(), public.connect_preview(text),
  public.connect_with(text, uuid, text), public.my_connections(), public.remove_connection(uuid), public.my_points() to authenticated;
