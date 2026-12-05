-- RevelUp update 4: ticket emails and day-before reminders
alter table public.tickets add column if not exists emailed_at timestamptz;
alter table public.tickets add column if not exists reminded_at timestamptz;

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- every day at 22:00 UTC (9 am Sydney in summer, 8 am in winter): email tomorrow's ticket holders
select cron.unschedule(jobid) from cron.job where jobname = 'revelup-reminders';
select cron.schedule('revelup-reminders', '0 22 * * *', $$
  select net.http_post(
    url := 'https://lexwhdsjrpzpklnxngnc.supabase.co/functions/v1/ticket-email',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"type":"reminders"}'::jsonb
  );
$$);
