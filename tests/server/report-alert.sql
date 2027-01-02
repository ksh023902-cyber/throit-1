-- supabase/report-alert.sql 확인: npm run test:sql
\set ON_ERROR_STOP on
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f7');
set role authenticated; set request.uid = '00000000-0000-0000-0000-0000000000f7';
insert into public.reports (reporter_id, kind, target_id, author_id, reason) values (auth.uid(), 'post', 'p1', 'x', 'spam'), (auth.uid(), 'comment', 'c1', 'x', 'other');
do $$ begin perform public.claim_report_alert(); raise exception 'app could claim'; exception when insufficient_privilege then null; end $$;
do $$ begin perform 1 from public.report_alerts; raise exception 'app could read'; exception when insufficient_privilege then null; end $$;
reset role; set role service_role;
do $$ declare ids uuid[]; begin
  select array_agg(id) into ids from public.claim_report_alert();
  if cardinality(ids) <> 2 then raise exception 'expected 2'; end if;
  if exists (select 1 from public.claim_report_alert()) then raise exception 'claimed twice'; end if;
  -- 메일이 실패한 채 10분이 지나면 다시 가져가요.
  update public.report_alerts set claimed_at = now() - interval '11 minutes';
  select array_agg(id) into ids from public.claim_report_alert();
  if cardinality(ids) <> 2 then raise exception 'not retried'; end if;
  perform public.finish_report_alert(ids);
end $$;
reset role;
insert into public.reports (reporter_id, kind, target_id, author_id, reason) values ('00000000-0000-0000-0000-0000000000f7', 'user', 'u1', 'u1', 'harassment');
do $$ begin
  if exists (select 1 from public.claim_report_alert()) then raise exception 'mailed again within 30 minutes'; end if;
  update public.report_alerts set alerted_at = now() - interval '31 minutes';
  if (select count(*) from public.claim_report_alert()) <> 1 then raise exception 'only the new report should be due'; end if;
  if (select count(*) from cron.job) <> 1 then raise exception 'job missing or duplicated'; end if;
end $$;
-- 예약 작업의 SQL이 실제로 돌아가요.
do $$ declare c text; begin select command into c from cron.job; execute c; if (select count(*) from net.calls) <> 1 then raise exception 'not called'; end if;
  update public.report_alerts set alerted_at = now(); execute c; if (select count(*) from net.calls) <> 1 then raise exception 'called with nothing to tell'; end if; end $$;
\echo REPORT ALERT OK
