-- RevelUp update 7: tell new co-hosts by email
alter table public.event_cohosts add column if not exists notified_at timestamptz;
create or replace function public.cohost_send_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://lexwhdsjrpzpklnxngnc.supabase.co/functions/v1/ticket-email',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"type":"pending"}'::jsonb);
  return null;
end $$;
drop trigger if exists cohosts_send_email on public.event_cohosts;
create trigger cohosts_send_email after insert on public.event_cohosts
  for each row execute function public.cohost_send_email();
revoke execute on function public.cohost_send_email() from public, anon, authenticated;
