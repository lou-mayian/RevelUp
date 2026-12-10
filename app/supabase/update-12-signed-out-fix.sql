-- RevelUp update 12: let signed-out visitors open the events page.
-- The events read rule calls these two checks; without this, visitors who are not signed in saw
-- "permission denied for function has_link_access". Both simply return false when nobody is signed in.
grant execute on function public.has_link_access(uuid), public.is_cohost(uuid) to anon;
