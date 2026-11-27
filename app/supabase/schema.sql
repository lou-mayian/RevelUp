-- Revel pilot database
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run more than once.

create extension if not exists pgcrypto;

-- ---------- profiles: one row per signed-in person ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  suburb text not null default '',
  bio text not null default '',
  interests text[] not null default '{}',
  role text not null default 'member' check (role in ('member','organiser','admin')),
  hue int not null default 200,
  notify_reminders boolean not null default true,
  created_at timestamptz not null default now()
);

-- create the profile automatically when someone signs in for the first time
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, hue)
  values (new.id, coalesce(new.raw_user_meta_data->>'name',''), floor(random()*360)::int)
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- who am I? used by the security rules below
create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'anon');
$$;

-- ---------- events ----------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  host_id uuid references public.profiles(id) on delete set null,
  title text not null,
  cat text not null default 'party',
  custom text not null default '',
  vis text not null default 'public' check (vis in ('public','private')),
  date date not null,
  start_time time not null,
  end_time time,
  venue text not null,
  address text not null default '',
  suburb text not null default '',
  description text not null default '',
  price numeric not null default 0,
  link text not null default '',
  capacity int not null default 0,
  status text not null default 'live' check (status in ('live','pending','removed')),
  created_at timestamptz not null default now()
);

-- is the current person the host of this event?
create or replace function public.is_host(ev uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.events e where e.id = ev and e.host_id = auth.uid());
$$;

-- ---------- rsvps: going / interested ----------
create table if not exists public.rsvps (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('going','interested')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- ---------- discussion posts ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);

-- ---------- run sheet / programme ----------
create table if not exists public.runsheet (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  t time not null,
  what text not null,
  who text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- each person's own trip plan for an event ----------
create table if not exists public.plans (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  travel_from text not null default '',
  mode text not null default 'drive',
  minutes int not null default 0,
  tasks jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- ---------- photos and clips ----------
create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  path text not null,
  kind text not null check (kind in ('video','image')),
  caption text not null default '',
  status text not null default 'pending' check (status in ('pending','live','removed')),
  created_at timestamptz not null default now()
);

-- ---------- reports ----------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('event','media','post')),
  target_id uuid not null,
  user_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  note text not null default '',
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now()
);

-- ---------- security rules (row level security) ----------
alter table public.profiles enable row level security;
alter table public.events   enable row level security;
alter table public.rsvps    enable row level security;
alter table public.posts    enable row level security;
alter table public.runsheet enable row level security;
alter table public.plans    enable row level security;
alter table public.media    enable row level security;
alter table public.reports  enable row level security;

-- profiles: signed-in people can see names; you can only edit your own; only admins can change roles (see trigger below)
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.protect_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is null in the SQL Editor (the project owner), so the owner can always change roles there
  if new.role is distinct from old.role and auth.uid() is not null and public.my_role() <> 'admin' then
    new.role := old.role;
  end if;
  return new;
end; $$;
drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role before update on public.profiles for each row execute procedure public.protect_role();

-- events: anyone (even signed out) can see live public events; hosts and admins see their own; organisers and admins can create
drop policy if exists "events read" on public.events;
create policy "events read" on public.events for select
  using (
    (status = 'live' and vis = 'public')
    or host_id = auth.uid()
    or public.my_role() = 'admin'
    or (vis = 'private' and status = 'live' and auth.uid() is not null)
  );
drop policy if exists "events insert" on public.events;
create policy "events insert" on public.events for insert to authenticated
  with check (host_id = auth.uid() and public.my_role() in ('organiser','admin'));
drop policy if exists "events update" on public.events;
create policy "events update" on public.events for update to authenticated
  using (host_id = auth.uid() or public.my_role() = 'admin');
drop policy if exists "events delete" on public.events;
create policy "events delete" on public.events for delete to authenticated
  using (host_id = auth.uid() or public.my_role() = 'admin');

-- rsvps: everyone signed in can see who's going; you manage only your own
drop policy if exists "rsvps read" on public.rsvps;
create policy "rsvps read" on public.rsvps for select using (true);
drop policy if exists "rsvps write own" on public.rsvps;
create policy "rsvps write own" on public.rsvps for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "rsvps update own" on public.rsvps;
create policy "rsvps update own" on public.rsvps for update to authenticated using (user_id = auth.uid());
drop policy if exists "rsvps delete own" on public.rsvps;
create policy "rsvps delete own" on public.rsvps for delete to authenticated using (user_id = auth.uid());

-- posts: signed-in people read and write; you, the host or an admin can delete
drop policy if exists "posts read" on public.posts;
create policy "posts read" on public.posts for select using (true);
drop policy if exists "posts insert" on public.posts;
create policy "posts insert" on public.posts for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "posts delete" on public.posts;
create policy "posts delete" on public.posts for delete to authenticated
  using (user_id = auth.uid() or public.my_role() = 'admin' or public.is_host(event_id));

-- run sheet: anyone can read; host or admin edits
drop policy if exists "runsheet read" on public.runsheet;
create policy "runsheet read" on public.runsheet for select using (true);
drop policy if exists "runsheet write" on public.runsheet;
create policy "runsheet write" on public.runsheet for all to authenticated
  using (public.is_host(event_id) or public.my_role() = 'admin')
  with check (public.is_host(event_id) or public.my_role() = 'admin');

-- plans: private to each person
drop policy if exists "plans own" on public.plans;
create policy "plans own" on public.plans for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- media: live items are public; your own and pending ones are yours; admins and hosts approve
drop policy if exists "media read" on public.media;
create policy "media read" on public.media for select
  using (status = 'live' or user_id = auth.uid() or public.my_role() = 'admin' or public.is_host(event_id));
drop policy if exists "media insert" on public.media;
create policy "media insert" on public.media for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "media update" on public.media;
create policy "media update" on public.media for update to authenticated
  using (public.my_role() = 'admin' or public.is_host(event_id) or user_id = auth.uid());
drop policy if exists "media delete" on public.media;
create policy "media delete" on public.media for delete to authenticated
  using (user_id = auth.uid() or public.my_role() = 'admin');

-- reports: anyone signed in can report; only admins read and close
drop policy if exists "reports insert" on public.reports;
create policy "reports insert" on public.reports for insert to authenticated with check (true);
drop policy if exists "reports admin" on public.reports;
create policy "reports admin" on public.reports for select to authenticated using (public.my_role() = 'admin');
drop policy if exists "reports admin update" on public.reports;
create policy "reports admin update" on public.reports for update to authenticated using (public.my_role() = 'admin');

-- ---------- admin helper: give someone a role by email ----------
create or replace function public.set_role_by_email(p_email text, p_role text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if public.my_role() <> 'admin' then
    raise exception 'Only admins can change roles';
  end if;
  if p_role not in ('member','organiser','admin') then
    raise exception 'Role must be member, organiser or admin';
  end if;
  select id into uid from auth.users where lower(email) = lower(p_email) limit 1;
  if uid is null then
    return 'No account with that email yet. Ask them to sign in once first.';
  end if;
  update public.profiles set role = p_role where id = uid;
  return 'Done: ' || p_email || ' is now ' || p_role;
end; $$;

-- ---------- storage bucket for photos and clips ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 104857600, array['video/mp4','video/quicktime','video/webm','image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public = true, file_size_limit = 104857600;

drop policy if exists "media bucket read" on storage.objects;
create policy "media bucket read" on storage.objects for select using (bucket_id = 'media');
drop policy if exists "media bucket upload own folder" on storage.objects;
create policy "media bucket upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media bucket delete own" on storage.objects;
create policy "media bucket delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and ((storage.foldername(name))[1] = auth.uid()::text or public.my_role() = 'admin'));

-- ---------- live updates for who's going and the discussion ----------
do $$
begin
  begin
    alter publication supabase_realtime add table public.rsvps;
  exception when duplicate_object then null; end;
  begin
    alter publication supabase_realtime add table public.posts;
  exception when duplicate_object then null; end;
end $$;

-- ---------- after running this file ----------
-- 1. Sign in to the app once with your own email.
-- 2. Come back here and run (with your email):
--    update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
-- 3. In the app, Menu → Admin → Roles, make Zara an organiser by her email once she has signed in.

-- ------------------------------------------------------------
-- API access (Data API grants)
-- New Supabase projects may not expose new tables to the API
-- automatically. These grants let the app reach the tables;
-- Row Level Security (above) still decides what each person can
-- see or change.
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;
