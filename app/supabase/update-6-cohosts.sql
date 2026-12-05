-- RevelUp update 6: co-hosts who can check people in
create table if not exists public.event_cohosts (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.event_cohosts enable row level security;
drop policy if exists "cohosts read" on public.event_cohosts;
create policy "cohosts read" on public.event_cohosts for select to authenticated
  using (user_id = auth.uid() or public.is_host(event_id) or public.my_role() = 'admin');
grant select on public.event_cohosts to authenticated;

create or replace function public.is_cohost(ev uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.event_cohosts c where c.event_id = ev and c.user_id = auth.uid());
$$;
create or replace function public.can_checkin(ev uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_host(ev) or public.is_cohost(ev) or public.my_role() = 'admin';
$$;

-- co-hosts can see the event and its tickets
drop policy if exists "events read" on public.events;
create policy "events read" on public.events for select
  using (
    host_id = auth.uid()
    or public.my_role() = 'admin'
    or (status = 'live' and vis = 'public')
    or (status = 'live' and vis = 'private' and community_id is null and auth.uid() is not null)
    or (status = 'live' and vis = 'private' and community_id is not null and public.is_member(community_id))
    or (status = 'live' and vis = 'link' and (public.has_link_access(id) or public.is_cohost(id)))
    or (community_id is not null and public.is_community_host(community_id))
  );
create or replace function public.event_visible_to_me(ev uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.events e where e.id = ev and (
      e.host_id = auth.uid()
      or public.my_role() = 'admin'
      or (e.status = 'live' and e.vis = 'public')
      or (e.status = 'live' and e.vis = 'private' and e.community_id is null and auth.uid() is not null)
      or (e.status = 'live' and e.vis = 'private' and e.community_id is not null and public.is_member(e.community_id))
      or (e.status = 'live' and e.vis = 'link' and (public.has_link_access(e.id) or public.is_cohost(e.id)))
      or (e.community_id is not null and public.is_community_host(e.community_id))
    ));
$$;
drop policy if exists "tickets read" on public.tickets;
create policy "tickets read" on public.tickets for select to authenticated
  using (user_id = auth.uid() or public.can_checkin(event_id));

-- names are visible to people who share an invite-link event too
create or replace function public.profile_visible(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select
    pid = auth.uid()
    or public.my_role() = 'admin'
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

-- check-in: host, co-hosts and admin
create or replace function public.check_in(ev uuid, ticket_code text, undo boolean default false)
returns table (code text, name text, guests int, food text[], status text, checked_in_at timestamptz, already boolean)
language plpgsql security definer set search_path = public as $$
declare t public.tickets; was timestamptz;
begin
  if not public.can_checkin(ev) then raise exception 'Only the host or a co-host can check people in'; end if;
  select * into t from public.tickets x where x.event_id = ev and x.code = upper(trim(ticket_code));
  if not found then raise exception 'No ticket with that number for this event'; end if;
  if t.status <> 'active' then raise exception 'This ticket was cancelled'; end if;
  was := t.checked_in_at;
  update public.tickets x set checked_in_at = case when undo then null else coalesce(x.checked_in_at, now()) end
    where x.id = t.id returning * into t;
  return query select t.code, coalesce(p.name, ''), t.guests, t.food, t.status, t.checked_in_at, (was is not null and not undo)
    from public.profiles p where p.id = t.user_id;
end $$;

-- the host adds or removes co-hosts by their RevelUp email
create or replace function public.add_cohost(ev uuid, cohost_email text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid; nm text;
begin
  if not (public.is_host(ev) or public.my_role() = 'admin') then raise exception 'Only the host can add co-hosts'; end if;
  select u.id into uid from auth.users u where lower(u.email) = lower(trim(cohost_email));
  if uid is null then raise exception 'No RevelUp account with that email yet. Ask them to sign up first (getting a ticket is enough).'; end if;
  if uid = auth.uid() then raise exception 'You are already the host'; end if;
  insert into public.event_cohosts (event_id, user_id) values (ev, uid) on conflict do nothing;
  select coalesce(nullif(p.name, ''), 'them') into nm from public.profiles p where p.id = uid;
  return nm;
end $$;
create or replace function public.remove_cohost(ev uuid, cohost uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_host(ev) or public.my_role() = 'admin') then raise exception 'Only the host can remove co-hosts'; end if;
  delete from public.event_cohosts where event_id = ev and user_id = cohost;
end $$;
create or replace function public.list_cohosts(ev uuid)
returns table (user_id uuid, name text, email text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_host(ev) or public.my_role() = 'admin') then return; end if;
  return query select c.user_id, coalesce(p.name, ''), u.email::text
    from public.event_cohosts c left join public.profiles p on p.id = c.user_id left join auth.users u on u.id = c.user_id
    where c.event_id = ev order by c.added_at;
end $$;

revoke execute on function public.is_cohost(uuid), public.can_checkin(uuid), public.add_cohost(uuid, text),
  public.remove_cohost(uuid, uuid), public.list_cohosts(uuid) from public, anon;
grant execute on function public.is_cohost(uuid), public.can_checkin(uuid), public.add_cohost(uuid, text),
  public.remove_cohost(uuid, uuid), public.list_cohosts(uuid) to authenticated;
