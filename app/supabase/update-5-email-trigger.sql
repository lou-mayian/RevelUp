-- RevelUp update 5: the database asks for the ticket email (works on every app version)
alter table public.tickets add column if not exists email_pending boolean not null default false;

create or replace function public.ticket_mark_email()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status <> 'active' or old.guests <> new.guests
     or old.food <> new.food or old.food_note <> new.food_note) then
    new.email_pending := true;
  end if;
  return new;
end $$;
drop trigger if exists tickets_mark_email on public.tickets;
create trigger tickets_mark_email before insert or update on public.tickets
  for each row execute function public.ticket_mark_email();

create or replace function public.ticket_send_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://lexwhdsjrpzpklnxngnc.supabase.co/functions/v1/ticket-email',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"type":"pending"}'::jsonb);
  return null;
end $$;
drop trigger if exists tickets_send_email on public.tickets;
create trigger tickets_send_email after insert or update on public.tickets
  for each row when (new.email_pending) execute function public.ticket_send_email();
revoke execute on function public.ticket_send_email(), public.ticket_mark_email() from public, anon, authenticated;

-- safety net: every 10 minutes, send anything still waiting
select cron.unschedule(jobid) from cron.job where jobname = 'revelup-pending-emails';
select cron.schedule('revelup-pending-emails', '*/10 * * * *', $$
  select net.http_post(url := 'https://lexwhdsjrpzpklnxngnc.supabase.co/functions/v1/ticket-email',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"type":"pending"}'::jsonb);
$$);

-- send the test tickets that were made before emails existed
update public.tickets set email_pending = true where status = 'active' and emailed_at is null;
