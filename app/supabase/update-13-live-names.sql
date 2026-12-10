-- RevelUp update 13: Live Wall names are hidden unless the poster chooses to show theirs.
alter table public.live_posts add column if not exists show_name boolean not null default false;
drop function if exists public.live_post(uuid, text);
create or replace function public.live_post(ev uuid, file_path text, show_name boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if not public.live_can_post(ev) then raise exception 'The Live Wall is open to ticket holders during the event'; end if;
  if split_part(file_path, '/', 1) <> auth.uid()::text then raise exception 'Upload your own photo'; end if;
  if exists (select 1 from public.live_posts p where p.user_id = auth.uid() and p.created_at > now() - interval '15 seconds') then
    raise exception 'Nice one! Wait a few seconds before posting again';
  end if;
  insert into public.live_posts (event_id, user_id, path, show_name) values (ev, auth.uid(), file_path, coalesce(show_name, false)) returning id into pid;
  return pid;
end $$;
revoke execute on function public.live_post(uuid, text, boolean) from public, anon;
grant execute on function public.live_post(uuid, text, boolean) to authenticated;
