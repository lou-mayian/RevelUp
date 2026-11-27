-- RevelUp update 1: communities
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run again.
--
-- What it adds:
--   * communities (like Scape) that people join with an invite code
--   * events can belong to a community and be "members only"
--   * community hosts (like Zara) can create and manage their community's events
--   * posts, RSVPs, run sheets and photos of private events are only visible to people who can see the event
--   * creates the Scape community and makes every admin its host

-- ---------- tables ----------
create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  slug text not null unique,
  description text not null default '',
  invite_code text not null unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member','host')),
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

alter table public.events add column if not exists community_id uuid references public.communities(id) on delete set null;
create index if not exists events_community_idx on public.events (community_id);
create index if not exists community_members_user_idx on public.community_members (user_id);

-- ---------- helpers ----------
create or replace function public.is_member(c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.community_members m where m.community_id = c and m.user_id = auth.uid());
$$;

create or replace function public.is_community_host(c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.community_members m where m.community_id = c and m.user_id = auth.uid() and m.role = 'host');
$$;

-- runs as the person asking, so the events rules decide the answer
create or replace function public.can_see_event(ev uuid)
returns boolean language sql stable set search_path = public as $$
  select exists (select 1 from public.events e where e.id = ev);
$$;

-- ---------- security rules ----------
alter table public.communities enable row level security;
alter table public.community_members enable row level security;

drop policy if exists "communities read" on public.communities;
create policy "communities read" on public.communities for select to authenticated
  using (public.is_member(id) or public.my_role() = 'admin');
drop policy if exists "communities update" on public.communities;
create policy "communities update" on public.communities for update to authenticated
  using (public.is_community_host(id) or public.my_role() = 'admin');
drop policy if exists "communities delete" on public.communities;
create policy "communities delete" on public.communities for delete to authenticated
  using (public.my_role() = 'admin');

drop policy if exists "members read" on public.community_members;
create policy "members read" on public.community_members for select to authenticated
  using (public.is_member(community_id) or public.my_role() = 'admin');
drop policy if exists "members update" on public.community_members;
create policy "members update" on public.community_members for update to authenticated
  using (public.is_community_host(community_id) or public.my_role() = 'admin');
drop policy if exists "members delete" on public.community_members;
create policy "members delete" on public.community_members for delete to authenticated
  using (user_id = auth.uid() or public.is_community_host(community_id) or public.my_role() = 'admin');

-- events: public events for everyone; community members-only events for members; hosts and admins see their own
drop policy if exists "events read" on public.events;
create policy "events read" on public.events for select
  using (
    host_id = auth.uid()
    or public.my_role() = 'admin'
    or (status = 'live' and vis = 'public')
    or (status = 'live' and vis = 'private' and community_id is null and auth.uid() is not null)
    or (status = 'live' and vis = 'private' and community_id is not null and public.is_member(community_id))
    or (community_id is not null and public.is_community_host(community_id))
  );
drop policy if exists "events insert" on public.events;
create policy "events insert" on public.events for insert to authenticated
  with check (
    host_id = auth.uid() and (
      public.my_role() = 'admin'
      or (public.my_role() = 'organiser' and community_id is null)
      or (community_id is not null and public.is_community_host(community_id))
    )
  );
drop policy if exists "events update" on public.events;
create policy "events update" on public.events for update to authenticated
  using (host_id = auth.uid() or public.my_role() = 'admin' or (community_id is not null and public.is_community_host(community_id)));

-- things attached to an event follow the event's visibility
drop policy if exists "rsvps read" on public.rsvps;
create policy "rsvps read" on public.rsvps for select using (public.can_see_event(event_id));
drop policy if exists "rsvps write own" on public.rsvps;
create policy "rsvps write own" on public.rsvps for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_event(event_id));
drop policy if exists "posts read" on public.posts;
create policy "posts read" on public.posts for select using (public.can_see_event(event_id));
drop policy if exists "posts insert" on public.posts;
create policy "posts insert" on public.posts for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_event(event_id));
drop policy if exists "runsheet read" on public.runsheet;
create policy "runsheet read" on public.runsheet for select using (public.can_see_event(event_id));
drop policy if exists "media read" on public.media;
create policy "media read" on public.media for select
  using ((status = 'live' and public.can_see_event(event_id)) or user_id = auth.uid() or public.my_role() = 'admin' or public.is_host(event_id));

-- community hosts can manage the run sheet and photos of their community's events too
create or replace function public.is_host(ev uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.events e
    where e.id = ev
      and (e.host_id = auth.uid()
           or (e.community_id is not null and exists (
                 select 1 from public.community_members m
                 where m.community_id = e.community_id and m.user_id = auth.uid() and m.role = 'host')))
  );
$$;

-- ---------- actions the app calls ----------
create or replace function public.make_invite_code(p_name text)
returns text language sql volatile set search_path = public as $$
  select upper(coalesce(nullif(substr(regexp_replace(p_name, '[^A-Za-z]', '', 'g'), 1, 5), ''), 'JOIN'))
         || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 4));
$$;

-- join a community with its invite code
create or replace function public.join_community(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare c public.communities;
begin
  if auth.uid() is null then
    return json_build_object('ok', false, 'message', 'Please sign in first.');
  end if;
  select * into c from public.communities where upper(invite_code) = upper(trim(p_code)) limit 1;
  if not found then
    return json_build_object('ok', false, 'message', 'That invite code doesn''t match a community. Check it and try again.');
  end if;
  insert into public.community_members (community_id, user_id) values (c.id, auth.uid())
  on conflict (community_id, user_id) do nothing;
  return json_build_object('ok', true, 'id', c.id, 'name', c.name);
end; $$;

-- create a community (organisers and admins); the creator becomes its host
create or replace function public.create_community(p_name text, p_description text default '')
returns json language plpgsql security definer set search_path = public as $$
declare c public.communities; v_slug text;
begin
  if public.my_role() not in ('organiser','admin') then
    raise exception 'Only organisers and admins can create communities';
  end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 then
    raise exception 'Give the community a name';
  end if;
  v_slug := trim(both '-' from lower(regexp_replace(trim(p_name), '[^a-zA-Z0-9]+', '-', 'g'))) || '-' || substr(md5(random()::text), 1, 4);
  insert into public.communities (name, slug, description, invite_code, created_by)
  values (trim(p_name), v_slug, coalesce(p_description, ''), public.make_invite_code(p_name), auth.uid())
  returning * into c;
  insert into public.community_members (community_id, user_id, role) values (c.id, auth.uid(), 'host');
  return json_build_object('ok', true, 'id', c.id, 'name', c.name, 'invite_code', c.invite_code);
end; $$;

-- make a new invite code (the old one stops working)
create or replace function public.new_invite_code(p_community uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_code text; v_name text;
begin
  if not (public.is_community_host(p_community) or public.my_role() = 'admin') then
    raise exception 'Only the community host or an admin can do that';
  end if;
  select name into v_name from public.communities where id = p_community;
  v_code := public.make_invite_code(v_name);
  update public.communities set invite_code = v_code where id = p_community;
  return v_code;
end; $$;

-- make someone a host of a community, by email (host or admin only)
create or replace function public.set_community_host(p_community uuid, p_email text)
returns text language plpgsql security definer set search_path = public as $$
declare v_uid uuid;
begin
  if not (public.is_community_host(p_community) or public.my_role() = 'admin') then
    raise exception 'Only the community host or an admin can do that';
  end if;
  select id into v_uid from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if v_uid is null then
    return 'No account with that email yet. Ask them to sign in to RevelUp once first.';
  end if;
  insert into public.community_members (community_id, user_id, role) values (p_community, v_uid, 'host')
  on conflict (community_id, user_id) do update set role = 'host';
  return 'Done: ' || p_email || ' is now a host of this community.';
end; $$;

-- ---------- API access ----------
grant select on public.communities, public.community_members to authenticated;
grant update, delete on public.communities, public.community_members to authenticated;
grant execute on function public.join_community(text), public.create_community(text, text),
  public.new_invite_code(uuid), public.set_community_host(uuid, text),
  public.is_member(uuid), public.is_community_host(uuid), public.can_see_event(uuid) to authenticated;
grant execute on function public.can_see_event(uuid) to anon;
-- signed-out visitors can look, but the rules above show them no communities
grant select on public.communities to anon;

-- ---------- the Scape community ----------
do $$
declare cid uuid;
begin
  if not exists (select 1 from public.communities where slug = 'scape') then
    insert into public.communities (name, slug, description, invite_code)
    values ('Scape', 'scape', 'Events for Scape residents', 'SCAPE-' || upper(substr(md5(random()::text), 1, 4)))
    returning id into cid;
    insert into public.community_members (community_id, user_id, role)
    select cid, p.id, 'host' from public.profiles p where p.role = 'admin'
    on conflict (community_id, user_id) do update set role = 'host';
  end if;
end $$;

-- shows the Scape invite code: residents type this (or open revelup.pages.dev/#join-CODE) to join
select name, invite_code from public.communities order by created_at;
