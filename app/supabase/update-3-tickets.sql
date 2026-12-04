-- RevelUp update 3: invite-link events and tickets
--  * a new "Only people with the invite link" setting (vis = 'link'). The link carries a secret
--    token; opening it records that you were invited. Nobody else can see or find the event.
--  * free tickets: a ticket number (code), +1 guests, food needs, a ticket limit, and check-in
--  * tickets are only created, cancelled or checked in through the functions below, which check
--    the rules (signed in, can see the event, not sold out, not past, free for now)
--  * prepared for paid tickets later (amount_cents, payment_ref)

-- ---------- events: link setting and ticket settings ----------
alter table public.events drop constraint if exists events_vis_check;
alter table public.events add constraint events_vis_check check (vis in ('public','private','link'));
alter table public.events add column if not exists tickets_on boolean not null default false;
alter table public.events add column if not exists max_guests int not null default 0;
alter table public.events add column if not exists ask_food boolean not null default true;
alter table public.events drop constraint if exists events_max_guests;
alter table public.events add constraint events_max_guests check (max_guests between 0 and 5);

-- the secret part of each invite link, kept apart so only the host can read it
create table if not exists public.event_links (
  event_id uuid primary key references public.events(id) on delete cascade,
  token text not null default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);
alter table public.event_links enable row level security;
revoke all on public.event_links from anon, authenticated;

-- people who opened an invite link
create table if not exists public.event_access (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.event_access enable row level security;
drop policy if exists "access read own" on public.event_access;
create policy "access read own" on public.event_access for select to authenticated using (user_id = auth.uid());

create or replace function public.has_link_access(ev uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.event_access a where a.event_id = ev and a.user_id = auth.uid());
$$;

-- ---------- tickets ----------
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null unique,
  guests int not null default 0 check (guests between 0 and 5),
  food text[] not null default '{}',
  food_note text not null default '' check (char_length(food_note) <= 200),
  status text not null default 'active' check (status in ('active','cancelled')),
  checked_in_at timestamptz,
  amount_cents int not null default 0,
  payment_ref text,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index if not exists tickets_event on public.tickets(event_id);
alter table public.tickets enable row level security;
-- you see your own tickets; hosts and admins see the tickets for their events
drop policy if exists "tickets read" on public.tickets;
create policy "tickets read" on public.tickets for select to authenticated
  using (user_id = auth.uid() or public.is_host(event_id) or public.my_role() = 'admin');
-- no insert/update/delete rules: changes only happen through the functions below

-- ---------- who can see an event ----------
drop policy if exists "events read" on public.events;
create policy "events read" on public.events for select
  using (
    host_id = auth.uid()
    or public.my_role() = 'admin'
    or (status = 'live' and vis = 'public')
    or (status = 'live' and vis = 'private' and community_id is null and auth.uid() is not null)
    or (status = 'live' and vis = 'private' and community_id is not null and public.is_member(community_id))
    or (status = 'live' and vis = 'link' and public.has_link_access(id))
    or (community_id is not null and public.is_community_host(community_id))
  );

-- the same rule, for use inside the functions below
create or replace function public.event_visible_to_me(ev uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.events e where e.id = ev and (
      e.host_id = auth.uid()
      or public.my_role() = 'admin'
      or (e.status = 'live' and e.vis = 'public')
      or (e.status = 'live' and e.vis = 'private' and e.community_id is null and auth.uid() is not null)
      or (e.status = 'live' and e.vis = 'private' and e.community_id is not null and public.is_member(e.community_id))
      or (e.status = 'live' and e.vis = 'link' and public.has_link_access(e.id))
      or (e.community_id is not null and public.is_community_host(e.community_id))
    ));
$$;

-- ---------- invite links ----------
-- a short preview, so someone who isn't signed in yet can see what they're invited to
drop function if exists public.event_preview(uuid, text);
create or replace function public.event_preview(ev uuid, tok text)
returns table (id uuid, title text, date date, start_time time, venue text, suburb text, cover_path text, host_name text)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.date, e.start_time, e.venue, e.suburb, e.cover_path, coalesce(p.name, '')
  from public.events e left join public.profiles p on p.id = e.host_id
  where e.id = ev and e.status = 'live'
    and (e.vis = 'public' or exists (select 1 from public.event_links l where l.event_id = e.id and l.token = event_preview.tok));
$$;

-- opening the link while signed in: remember that this person was invited
drop function if exists public.open_event_link(uuid, text);
create or replace function public.open_event_link(ev uuid, tok text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if not exists (select 1 from public.event_links l join public.events e on e.id = l.event_id
                 where l.event_id = ev and l.token = tok and e.status = 'live') then return false; end if;
  insert into public.event_access (event_id, user_id) values (ev, auth.uid()) on conflict do nothing;
  return true;
end $$;

-- the host gets the invite link's secret (made the first time), or a new one if fresh is true
-- (a new one stops the old link working for people who haven't opened it yet)
create or replace function public.event_link(ev uuid, fresh boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if not (public.is_host(ev) or public.my_role() = 'admin') then raise exception 'Only the host can do that'; end if;
  if fresh then delete from public.event_links where event_id = ev; end if;
  insert into public.event_links (event_id) values (ev) on conflict (event_id) do nothing;
  select l.token into t from public.event_links l where l.event_id = ev;
  return t;
end $$;

-- ---------- tickets: get, cancel, check in ----------
create or replace function public.make_ticket_code()
returns text language plpgsql set search_path = public as $$
declare c text; chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  loop
    c := 'RU-';
    for i in 1..6 loop c := c || substr(chars, 1 + floor(random() * length(chars))::int, 1); end loop;
    exit when not exists (select 1 from public.tickets where code = c);
  end loop;
  return c;
end $$;

create or replace function public.get_ticket(ev uuid, n_guests int default 0, food_list text[] default '{}', note text default '')
returns text language plpgsql security definer set search_path = public as $$
declare e public.events; used int; t public.tickets; had boolean; allowed text[] := array['halal','vegetarian','vegan','no pork','no beef','gluten free','nut allergy','dairy free'];
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select * into e from public.events where id = ev for update;  -- one at a time, so the limit can't be passed
  if not found or not public.event_visible_to_me(ev) then raise exception 'Event not found'; end if;
  if e.status <> 'live' then raise exception 'This event is not open yet'; end if;
  if not e.tickets_on then raise exception 'This event does not use tickets'; end if;
  if e.date < (now() at time zone 'Australia/Sydney')::date then raise exception 'This event has finished'; end if;
  if coalesce(e.price, 0) > 0 then raise exception 'Paid tickets are coming soon'; end if;
  n_guests := coalesce(n_guests, 0);
  if n_guests < 0 or n_guests > e.max_guests then raise exception 'You can bring up to % guest(s)', e.max_guests; end if;
  food_list := coalesce((select array_agg(distinct f) from unnest(coalesce(food_list, '{}')) f where f = any(allowed)), '{}');
  note := left(coalesce(note, ''), 200);

  select * into t from public.tickets where event_id = ev and user_id = auth.uid();
  had := found;
  select coalesce(sum(1 + guests), 0) into used from public.tickets
    where event_id = ev and status = 'active' and user_id <> auth.uid();
  if e.capacity > 0 and used + 1 + n_guests > e.capacity then
    if e.capacity - used <= 0 then raise exception 'Sorry, this event is sold out';
    else raise exception 'Only % place(s) left', e.capacity - used; end if;
  end if;

  if had then
    update public.tickets set guests = n_guests, food = food_list, food_note = note, status = 'active'
      where id = t.id returning * into t;
  else
    insert into public.tickets (event_id, user_id, code, guests, food, food_note)
      values (ev, auth.uid(), public.make_ticket_code(), n_guests, food_list, note) returning * into t;
  end if;
  insert into public.rsvps (event_id, user_id, status) values (ev, auth.uid(), 'going')
    on conflict (event_id, user_id) do update set status = 'going';
  return t.code;
end $$;

create or replace function public.cancel_ticket(ev uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.tickets set status = 'cancelled' where event_id = ev and user_id = auth.uid() and checked_in_at is null;
  delete from public.rsvps where event_id = ev and user_id = auth.uid();
end $$;

-- the host scans or types a ticket number at the door
create or replace function public.check_in(ev uuid, ticket_code text, undo boolean default false)
returns table (code text, name text, guests int, food text[], status text, checked_in_at timestamptz, already boolean)
language plpgsql security definer set search_path = public as $$
declare t public.tickets; was timestamptz;
begin
  if not (public.is_host(ev) or public.my_role() = 'admin') then raise exception 'Only the host can check people in'; end if;
  select * into t from public.tickets x where x.event_id = ev and x.code = upper(trim(ticket_code));
  if not found then raise exception 'No ticket with that number for this event'; end if;
  if t.status <> 'active' then raise exception 'This ticket was cancelled'; end if;
  was := t.checked_in_at;
  update public.tickets x set checked_in_at = case when undo then null else coalesce(x.checked_in_at, now()) end
    where x.id = t.id returning * into t;
  return query select t.code, coalesce(p.name, ''), t.guests, t.food, t.status, t.checked_in_at, (was is not null and not undo)
    from public.profiles p where p.id = t.user_id;
end $$;

-- ---------- permissions ----------
revoke execute on function public.get_ticket(uuid, int, text[], text), public.cancel_ticket(uuid),
  public.check_in(uuid, text, boolean), public.open_event_link(uuid, text), public.event_link(uuid, boolean),
  public.make_ticket_code(), public.has_link_access(uuid), public.event_visible_to_me(uuid) from public, anon;
grant execute on function public.get_ticket(uuid, int, text[], text), public.cancel_ticket(uuid),
  public.check_in(uuid, text, boolean), public.open_event_link(uuid, text), public.event_link(uuid, boolean),
  public.has_link_access(uuid), public.event_visible_to_me(uuid) to authenticated;
grant execute on function public.event_preview(uuid, text) to anon, authenticated;
grant select on public.tickets, public.event_access to authenticated;

-- how many places are taken (people + their guests), for anyone who can see the event
create or replace function public.ticket_stats(ev uuid)
returns table (taken int, capacity int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.event_visible_to_me(ev) then return; end if;
  return query select coalesce((select sum(1 + t.guests) from public.tickets t where t.event_id = ev and t.status = 'active'), 0)::int,
                      e.capacity from public.events e where e.id = ev;
end $$;
revoke execute on function public.ticket_stats(uuid) from public, anon;
grant execute on function public.ticket_stats(uuid) to authenticated;
