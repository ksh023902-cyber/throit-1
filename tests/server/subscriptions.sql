-- 빈 Postgres에서 social.sql + subscriptions.sql을 확인해요: npm run test:sql
\set ON_ERROR_STOP on
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');
do $$ begin
  if (select string_agg(plan || ':' || coalesce(comments_per_month::text, '-') || '/' || coalesce(posts_per_month::text, '-'), ' ' order by plan) from public.plan_limits) <> 'basic:10/10 free:10/10 premium:-/-' then raise exception 'unexpected default limits'; end if;
end $$;
-- 아래 확인은 작은 숫자로 해요.
update public.plan_limits set comments_per_month = 2, posts_per_month = 1 where plan in ('free', 'basic');
insert into public.subscriptions (user_id, active, plan, current_period_end) values
  ('00000000-0000-0000-0000-00000000000b', true, 'premium', now() + interval '1 day'),
  ('00000000-0000-0000-0000-00000000000c', true, 'basic', now() + interval '1 day');

create or replace function pg_temp.fails(q text, want text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm not like want then raise exception 'expected %, got %', want, sqlerrm; end if; return;
  end;
  raise exception 'should have failed: %', q;
end $$;
create or replace function pg_temp.eq(got text, want text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'expected %, got %', want, got; end if; end $$;

set role authenticated;
-- 무료: 댓글 2개, 필렛 1개까지. 고쳐 올리기는 세지 않고, 지워도 다시 늘지 않아요.
set request.uid = '00000000-0000-0000-0000-00000000000a';
select pg_temp.eq(public.my_plan()->>'plan', 'free');
insert into public.likes (post_id, user_id) values ('p1', auth.uid());
insert into public.comments (post_id, user_id, body) values ('p1', auth.uid(), '1'), ('p1', auth.uid(), '2');
select pg_temp.fails($$insert into public.comments (post_id, user_id, body) values ('p1', auth.uid(), '3')$$, 'throit_limit_comments');
delete from public.comments where body = '1';
select pg_temp.fails($$insert into public.comments (post_id, user_id, body) values ('p1', auth.uid(), '3')$$, 'throit_limit_comments');
insert into public.posts (id, author_id, page) values ('a1', auth.uid(), '{}');
insert into public.posts (id, author_id, page) values ('a1', auth.uid(), '{"v":2}') on conflict (id) do update set page = excluded.page;
select pg_temp.fails($$insert into public.posts (id, author_id, page) values ('a2', auth.uid(), '{}')$$, 'throit_limit_posts');
select pg_temp.eq(public.my_plan()::text, '{"plan": "free", "posts": {"used": 1, "limit": 1}, "comments": {"used": 2, "limit": 2}}');
select pg_temp.eq(public.is_subscriber()::text, 'false');
select pg_temp.fails($$insert into public.vault_state (user_id, data, updated_at) values (auth.uid(), '{}', now())$$, '%row-level security%');
select pg_temp.fails($$update public.subscriptions set plan = 'premium'$$, '%permission denied%');
select pg_temp.fails($$update public.monthly_usage set comments = 0$$, '%permission denied%');
select pg_temp.fails($$select public.plan_of(auth.uid())$$, '%permission denied%');
-- 베이직: 한도는 무료와 같고 서버 보관은 안 돼요.
set request.uid = '00000000-0000-0000-0000-00000000000c';
select pg_temp.eq(public.my_plan()->>'plan', 'basic');
select pg_temp.eq(public.is_subscriber()::text, 'false');
insert into public.posts (id, author_id, page) values ('c1', auth.uid(), '{}');
select pg_temp.fails($$insert into public.posts (id, author_id, page) values ('c2', auth.uid(), '{}')$$, 'throit_limit_posts');
-- 프리미엄: 무제한, 서버 보관
set request.uid = '00000000-0000-0000-0000-00000000000b';
insert into public.comments (post_id, user_id, body) select 'p1', auth.uid(), 'n' || i from generate_series(1, 50) i;
insert into public.posts (id, author_id, page) select 'b' || i, auth.uid(), '{}' from generate_series(1, 20) i;
insert into public.vault_state (user_id, data, updated_at) values (auth.uid(), '{}', now());
select pg_temp.eq(public.my_plan()->'comments'->>'used', '50');
reset role;
-- 기간이 끝나면 무료로, 지난달 사용량은 이번 달에 세지 않아요.
update public.subscriptions set current_period_end = now() - interval '1 second' where plan = 'premium';
update public.monthly_usage set month = month - interval '1 month';
set role authenticated;
select pg_temp.eq(public.my_plan()->>'plan', 'free');
insert into public.comments (post_id, user_id, body) values ('p1', auth.uid(), 'next month');
select pg_temp.eq(public.my_plan()->'comments'->>'used', '1');
reset role;
\echo SQL OK
