-- RevelUp update 8: points (worked out from check-ins, so nobody can add points by hand)
--  +10 for each event you attend (scanned in), +5 for each guest who came with you,
--  +3 for each person scanned in at an event you host (up to 100 points per event; your own ticket doesn't count)
create or replace function public.my_points()
returns table (attended int, friends int, hosted_people int, attend_pts int, friend_pts int, host_pts int, total int)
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
  )
  select a.n, a.g, h.ppl, a.n * 10, a.g * 5, h.pts, a.n * 10 + a.g * 5 + h.pts from a, h;
$$;
revoke execute on function public.my_points() from public, anon;
grant execute on function public.my_points() to authenticated;
