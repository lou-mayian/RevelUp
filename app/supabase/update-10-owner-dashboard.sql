-- RevelUp update 10: owner dashboard numbers (admins only)
create or replace function public.owner_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare syd_today date := (now() at time zone 'Australia/Sydney')::date; res jsonb;
begin
  if public.my_role() <> 'admin' then raise exception 'Owner only'; end if;
  select jsonb_build_object(
    'as_of', now(),
    'users', (select count(*) from auth.users),
    'users_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'active_7d', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'events_upcoming', (select count(*) from public.events where status = 'live' and date >= syd_today),
    'events_past', (select count(*) from public.events where status = 'live' and date < syd_today),
    'events_waiting', (select count(*) from public.events where status = 'pending'),
    'tickets', (select count(*) from public.tickets where status = 'active'),
    'people', (select coalesce(sum(1 + guests), 0) from public.tickets where status = 'active'),
    'checked_in', (select count(*) from public.tickets where status = 'active' and checked_in_at is not null),
    'connections', (select count(*) from public.connections),
    'photos', (select count(*) from public.media where status = 'live'),
    'photos_waiting', (select count(*) from public.media where status = 'pending'),
    'emails_sent', (select count(*) from public.tickets where emailed_at is not null) + (select count(*) from public.tickets where reminded_at is not null) + (select count(*) from public.event_cohosts where notified_at is not null),
    'emails_waiting', (select count(*) from public.tickets where email_pending and status = 'active'),
    'events', coalesce((select jsonb_agg(x order by x->>'date') from (
       select jsonb_build_object('id', e.id, 'title', e.title, 'date', e.date, 'start', e.start_time, 'vis', e.vis,
         'capacity', e.capacity, 'host', coalesce(p.name, ''),
         'tickets', (select count(*) from public.tickets t where t.event_id = e.id and t.status = 'active'),
         'people', (select coalesce(sum(1 + t.guests), 0) from public.tickets t where t.event_id = e.id and t.status = 'active'),
         'arrived', (select coalesce(sum(1 + t.guests), 0) from public.tickets t where t.event_id = e.id and t.status = 'active' and t.checked_in_at is not null),
         'going', (select count(*) from public.rsvps r where r.event_id = e.id and r.status = 'going'),
         'photos', (select count(*) from public.media m where m.event_id = e.id and m.status = 'live')) x
       from public.events e left join public.profiles p on p.id = e.host_id
       where e.status = 'live' and e.date >= syd_today - 30) s), '[]'::jsonb),
    'recent_users', coalesce((select jsonb_agg(x) from (
       select jsonb_build_object('name', coalesce(nullif(p.name, ''), '(no name yet)'), 'email', u.email, 'joined', u.created_at, 'role', p.role) x
       from auth.users u left join public.profiles p on p.id = u.id order by u.created_at desc limit 15) s), '[]'::jsonb)
  ) into res;
  return res;
end $$;
revoke execute on function public.owner_stats() from public, anon;
grant execute on function public.owner_stats() to authenticated;
