-- throit 신고 알림: 새 신고가 들어오면 운영자에게 메일을 보내요.
-- 먼저 report-alert 함수를 배포하고 RESEND_API_KEY를 넣은 뒤(README '신고 알림'), 이 파일 전체를 SQL Editor에 붙여 넣고 Run.
-- 여러 번 실행해도 괜찮아요. 메일 키는 여기에 적지 않아요.

-- 1) 어떤 신고를 알렸는지. 앱에서는 읽거나 쓸 수 없어요.
create table if not exists public.report_alerts (
  report_id uuid primary key references public.reports(id) on delete cascade,
  claimed_at timestamptz not null,
  alerted_at timestamptz
);
alter table public.report_alerts enable row level security;
revoke all on public.report_alerts from anon, authenticated;
grant all on public.report_alerts to service_role;

-- 2) 알릴 신고를 가져가요. 메일은 30분에 한 통까지만 보내서, 신고가 몰려도 가입 메일 발송 한도를 쓰지 않아요.
--    보내다 실패해서 alerted_at이 비어 있으면 10분 뒤 다시 가져가요.
create or replace function public.claim_report_alert() returns table (id uuid, kind text, reason text)
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('throit_report_alert'));
  if exists (select 1 from public.report_alerts a where a.alerted_at > now() - interval '30 minutes'
    or (a.alerted_at is null and a.claimed_at > now() - interval '10 minutes')) then return; end if;
  return query
    with due as (
      insert into public.report_alerts as a (report_id, claimed_at)
      select r.id, now() from public.reports r
        left join public.report_alerts x on x.report_id = r.id
        where r.status = 'open' and x.alerted_at is null
      on conflict (report_id) do update set claimed_at = now()
      returning a.report_id)
    select r.id, r.kind, r.reason from due join public.reports r on r.id = due.report_id;
end $$;
create or replace function public.finish_report_alert(ids uuid[]) returns void
language sql security definer set search_path = '' as $$
  update public.report_alerts set alerted_at = now() where report_id = any(ids);
$$;
revoke execute on function public.claim_report_alert() from public, anon, authenticated;
revoke execute on function public.finish_report_alert(uuid[]) from public, anon, authenticated;
grant execute on function public.claim_report_alert() to service_role;
grant execute on function public.finish_report_alert(uuid[]) to service_role;

-- 3) 5분마다, 아직 알리지 않은 신고가 있을 때만 함수를 불러요.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('throit-report-alert', '*/5 * * * *', $job$
  select net.http_post(url := 'https://qipynsktdxmyzmmnwmrt.supabase.co/functions/v1/report-alert', timeout_milliseconds := 10000)
  where exists (select 1 from public.reports r left join public.report_alerts a on a.report_id = r.id where r.status = 'open' and a.alerted_at is null)
$job$);
