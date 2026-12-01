-- RevelUp update 2: privacy fixes, event flyers, profile photos
-- Run once in Supabase → SQL Editor. Safe to run again.
--
--  * event photos and clips become private: the app shows them through short-lived signed links,
--    only to people who can see the event
--  * a separate public "images" folder for event flyers/banners and profile photos
--  * profiles are only visible to people who share a community or an event with that person
--  * length limits on names, bios, comments, captions and event text

-- ---------- event photos: private ----------
update storage.buckets set public = false, file_size_limit = 104857600,
  allowed_mime_types = array['image/*','video/*']
where id = 'media';

drop policy if exists "media bucket read" on storage.objects;
create policy "media bucket read" on storage.objects for select
  using (
    bucket_id = 'media' and (
      (storage.foldername(storage.objects.name))[1] = auth.uid()::text
      or public.my_role() = 'admin'
      or exists (
        select 1 from public.media m
        where m.path = storage.objects.name
          and ((m.status = 'live' and public.can_see_event(m.event_id)) or public.is_host(m.event_id))
      )
    )
  );

-- ---------- flyers and profile photos: public images ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "images read" on storage.objects;
create policy "images read" on storage.objects for select using (bucket_id = 'images');
drop policy if exists "images upload own folder" on storage.objects;
create policy "images upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "images change own" on storage.objects;
create policy "images change own" on storage.objects for update to authenticated
  using (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "images delete own" on storage.objects;
create policy "images delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'images' and ((storage.foldername(name))[1] = auth.uid()::text or public.my_role() = 'admin'));

alter table public.events add column if not exists cover_path text not null default '';
alter table public.profiles add column if not exists avatar_path text not null default '';

-- ---------- profiles: only people you share something with ----------
create or replace function public.profile_visible(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select
    pid = auth.uid()
    or public.my_role() = 'admin'
    -- same community
    or exists (
      select 1 from public.community_members a
      join public.community_members b on b.community_id = a.community_id
      where a.user_id = auth.uid() and b.user_id = pid)
    -- took part in (or hosts) an event the viewer can see
    or exists (
      select 1 from public.events e
      where (e.host_id = pid
             or exists (select 1 from public.rsvps r where r.event_id = e.id and r.user_id = pid)
             or exists (select 1 from public.posts p where p.event_id = e.id and p.user_id = pid)
             or exists (select 1 from public.media m where m.event_id = e.id and m.user_id = pid))
        and (
          e.host_id = auth.uid()
          or (e.status = 'live' and e.vis = 'public')
          or (e.status = 'live' and e.vis = 'private' and e.community_id is null)
          or (e.status = 'live' and e.community_id is not null and public.is_member(e.community_id))
          or (e.community_id is not null and public.is_community_host(e.community_id))
        ));
$$;
grant execute on function public.profile_visible(uuid) to authenticated;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using (public.profile_visible(id));

-- ---------- length limits ----------
alter table public.posts drop constraint if exists posts_text_len;
alter table public.posts add constraint posts_text_len check (char_length(text) between 1 and 1000);
alter table public.media drop constraint if exists media_caption_len;
alter table public.media add constraint media_caption_len check (char_length(caption) <= 200);
alter table public.profiles drop constraint if exists profiles_lengths;
alter table public.profiles add constraint profiles_lengths
  check (char_length(name) <= 60 and char_length(coalesce(bio,'')) <= 300 and char_length(coalesce(suburb,'')) <= 60);
alter table public.events drop constraint if exists events_lengths;
alter table public.events add constraint events_lengths
  check (char_length(title) between 2 and 100 and char_length(description) <= 4000
         and char_length(venue) <= 120 and char_length(address) <= 200);
