-- throit 베이직·프리미엄 구독
-- 구독을 시작하는 날에만 실행해요. 먼저 social.sql을 실행한 뒤, 이 파일 전체를 SQL Editor에 붙여 넣고 Run.
-- 여러 번 실행해도 괜찮아요(한도 숫자는 이미 있으면 바꾸지 않아요).
-- social.sql을 나중에 다시 실행했다면 이 파일도 다시 실행하세요(댓글·보관 규칙이 겹쳐요).

-- 1) 요금제별 월 한도. null이면 무제한이에요. 앱을 다시 올리지 않고 여기 숫자만 바꾸면 돼요.
--    예) update public.plan_limits set comments_per_month = 30, posts_per_month = 10 where plan in ('free', 'basic');
create table if not exists public.plan_limits (
  plan text primary key check (plan in ('free', 'basic', 'premium')),
  comments_per_month int check (comments_per_month >= 0),
  posts_per_month int check (posts_per_month >= 0)
);
-- 무료·베이직 한도는 아직 정하지 않아서 무제한(null)으로 시작해요.
insert into public.plan_limits (plan, comments_per_month, posts_per_month) values
  ('free', null, null), ('basic', null, null), ('premium', null, null)
on conflict (plan) do nothing;
alter table public.plan_limits enable row level security;
revoke all on public.plan_limits from anon, authenticated;

-- 2) 구독 상태에 애플 결제 정보를 더해요. 쓰는 건 apple-subscription 함수(서버 키)만 할 수 있어요.
alter table public.subscriptions add column if not exists original_transaction_id text;
alter table public.subscriptions add column if not exists signed_at timestamptz;
create unique index if not exists subscriptions_original_tx_idx on public.subscriptions (original_transaction_id);

create or replace function public.plan_of(uid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when s.plan = 'basic' then 'basic' else 'premium' end
    from public.subscriptions s
    where s.user_id = uid and s.active and (s.current_period_end is null or s.current_period_end > now())
  ), 'free');
$$;
revoke execute on function public.plan_of(uuid) from public, anon, authenticated;

-- 서버 보관·기기 간 동기화(vault)는 이 함수를 쓰고 있어요. 이제 프리미엄만 해당돼요.
create or replace function public.is_subscriber() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.plan_of(auth.uid()) = 'premium';
$$;
revoke execute on function public.is_subscriber() from public, anon;
grant execute on function public.is_subscriber() to authenticated;

-- 3) 이번 달에 등록한 수(한국 시간 기준). 지워도 줄지 않아요.
create table if not exists public.monthly_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null,
  comments int not null default 0,
  posts int not null default 0,
  primary key (user_id, month)
);
alter table public.monthly_usage enable row level security;
revoke all on public.monthly_usage from anon, authenticated;

create or replace function public.usage_month() returns date
language sql stable set search_path = '' as $$ select date_trunc('month', now() at time zone 'Asia/Seoul')::date; $$;

-- 새로 등록될 때만 세요(이미 올린 필렛을 고치는 건 세지 않아요). 한도를 넘으면 등록을 취소해요.
create or replace function public.count_usage() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner_id uuid; used int; cap int;
begin
  if tg_table_name = 'comments' then
    owner_id := new.user_id;
    insert into public.monthly_usage as u (user_id, month, comments) values (owner_id, public.usage_month(), 1)
      on conflict (user_id, month) do update set comments = u.comments + 1 returning u.comments into used;
    select l.comments_per_month into cap from public.plan_limits l where l.plan = public.plan_of(owner_id);
  else
    owner_id := new.author_id;
    insert into public.monthly_usage as u (user_id, month, posts) values (owner_id, public.usage_month(), 1)
      on conflict (user_id, month) do update set posts = u.posts + 1 returning u.posts into used;
    select l.posts_per_month into cap from public.plan_limits l where l.plan = public.plan_of(owner_id);
  end if;
  if used > cap then raise exception 'throit_limit_%', tg_table_name using errcode = 'P0001'; end if;
  return null;
end $$;
revoke execute on function public.count_usage() from public, anon, authenticated;
drop trigger if exists comments_count_usage on public.comments;
create trigger comments_count_usage after insert on public.comments for each row execute function public.count_usage();
drop trigger if exists posts_count_usage on public.posts;
create trigger posts_count_usage after insert on public.posts for each row execute function public.count_usage();

-- 4) 앱이 읽는 내 요금제와 이번 달 사용량
create or replace function public.my_plan() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'plan', l.plan,
    'comments', jsonb_build_object('used', coalesce(u.comments, 0), 'limit', l.comments_per_month),
    'posts', jsonb_build_object('used', coalesce(u.posts, 0), 'limit', l.posts_per_month))
  from public.plan_limits l
  left join public.monthly_usage u on u.user_id = auth.uid() and u.month = public.usage_month()
  where l.plan = public.plan_of(auth.uid());
$$;
revoke execute on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- 5) 좋아요·댓글은 로그인하면 누구나 남겨요. 댓글 수는 위의 월 한도로만 막아요.
drop policy if exists "likes insert own" on public.likes;
create policy "likes insert own" on public.likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "comments insert own" on public.comments;
create policy "comments insert own" on public.comments for insert to authenticated with check (user_id = auth.uid());
