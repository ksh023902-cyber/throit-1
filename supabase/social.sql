-- throit 좋아요·댓글·팔로우·필렛 공유
-- Supabase 대시보드 → SQL Editor → New query 에 이 파일 전체를 붙여 넣고 Run 을 누르면 돼요.
-- 여러 번 실행해도 괜찮아요(이미 있는 건 건너뛰어요).

-- 1) 프로필: 아이디·소개·사진 주소
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null default '' check (char_length(handle) <= 40),
  bio text not null default '' check (char_length(bio) <= 300),
  photo_url text,
  updated_at timestamptz not null default now()
);

-- 아이디는 대소문자만 달라도 같은 것으로 보고 한 사람만 써요. 아직 정하지 않은 기본 아이디는 빼요.
create unique index if not exists profiles_handle_unique on public.profiles (lower(handle)) where lower(handle) not in ('', 'my.little.days');

-- 2) 올린 필렛: 페이지 내용(page)을 통째로 저장해요
create table if not exists public.posts (
  id text primary key check (id !~ '^seed-'),
  author_id uuid not null references auth.users(id) on delete cascade,
  page jsonb not null,
  hidden boolean not null default false,
  published_at timestamptz not null default now()
);
create index if not exists posts_published_idx on public.posts (published_at desc);

-- 3) 좋아요 (예시 필렛 'seed-…'에도 누를 수 있도록 post_id는 글자로 둬요)
create table if not exists public.likes (
  post_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- 4) 댓글
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

-- 5) 팔로우 (following_id: 상대 계정 id, 예시 작가는 그 아이디)
create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id text not null check (following_id <> follower_id::text),
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id)
);
create index if not exists follows_following_idx on public.follows (following_id);

-- 필렛별 좋아요·댓글 수
create or replace view public.post_counts with (security_invoker = true) as
  select post_id, sum(likes)::int as likes, sum(comments)::int as comments from (
    select post_id, 1 as likes, 0 as comments from public.likes
    union all
    select post_id, 0, 1 from public.comments
  ) x group by post_id;

-- 보안 규칙(Row Level Security): 누구나 읽을 수 있고, 쓰기·지우기는 내 것만 할 수 있어요.
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;

drop policy if exists "profiles read" on public.profiles;
drop policy if exists "profiles write own" on public.profiles;
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles read" on public.profiles for select using (true);
create policy "profiles write own" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "posts read" on public.posts;
drop policy if exists "posts insert own" on public.posts;
drop policy if exists "posts update own" on public.posts;
drop policy if exists "posts delete own" on public.posts;
create policy "posts read" on public.posts for select using (not hidden or author_id = auth.uid());
create policy "posts insert own" on public.posts for insert to authenticated with check (author_id = auth.uid());
create policy "posts update own" on public.posts for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "posts delete own" on public.posts for delete to authenticated using (author_id = auth.uid());

drop policy if exists "likes read" on public.likes;
drop policy if exists "likes insert own" on public.likes;
drop policy if exists "likes delete own" on public.likes;
create policy "likes read" on public.likes for select using (true);
create policy "likes insert own" on public.likes for insert to authenticated with check (user_id = auth.uid());
create policy "likes delete own" on public.likes for delete to authenticated using (user_id = auth.uid());

drop policy if exists "comments read" on public.comments;
drop policy if exists "comments insert own" on public.comments;
drop policy if exists "comments delete own" on public.comments;
create policy "comments read" on public.comments for select using (true);
create policy "comments insert own" on public.comments for insert to authenticated with check (user_id = auth.uid());
create policy "comments delete own" on public.comments for delete to authenticated using (user_id = auth.uid());

drop policy if exists "follows read" on public.follows;
drop policy if exists "follows insert own" on public.follows;
drop policy if exists "follows delete own" on public.follows;
create policy "follows read" on public.follows for select using (true);
create policy "follows insert own" on public.follows for insert to authenticated with check (follower_id = auth.uid());
create policy "follows delete own" on public.follows for delete to authenticated using (follower_id = auth.uid());

grant select on public.profiles, public.posts, public.likes, public.comments, public.follows, public.post_counts to anon, authenticated;
grant insert, update, delete on public.profiles, public.posts, public.likes, public.comments, public.follows to authenticated;

-- 사진 저장소: 필렛 사진·스티커·프로필 사진. 누구나 볼 수 있고, 내 폴더(내 계정 id)에만 올릴 수 있어요.
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 20971520)
on conflict (id) do update set public = true, file_size_limit = 20971520;

drop policy if exists "media upload own" on storage.objects;
drop policy if exists "media update own" on storage.objects;
drop policy if exists "media delete own" on storage.objects;
create policy "media upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media update own" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- ===== 유료 구독자: 필렛을 서버에 보관하고 여러 기기에서 맞춰요 =====

-- 6) 구독 상태. 앱(로그인한 사람)은 자기 것을 읽기만 하고, 바꾸는 건 결제 서비스(서버 키)나 이 SQL 편집기만 할 수 있어요.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default false,
  plan text,
  provider text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
drop policy if exists "subscriptions read own" on public.subscriptions;
create policy "subscriptions read own" on public.subscriptions for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;

create or replace function public.is_subscriber() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.subscriptions s where s.user_id = auth.uid() and s.active and (s.current_period_end is null or s.current_period_end > now()));
$$;
grant execute on function public.is_subscriber() to authenticated;

-- 7) 구독자의 필렛(책장·올린 필렛, 지운 기록) — 본인만 읽고 쓸 수 있어요.
create table if not exists public.vault_pages (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  page jsonb,
  updated_at timestamptz not null,
  server_at timestamptz not null default now(),
  primary key (user_id, key)
);
create index if not exists vault_pages_server_idx on public.vault_pages (user_id, server_at);

-- 8) 구독자의 나머지(프로필, 일기장, 숨김·보관, 스티커, 책장 순서)
create table if not exists public.vault_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null,
  server_at timestamptz not null default now()
);

-- 더 예전 것이 나중에 도착하면 덮어쓰지 않아요(나중에 바뀐 쪽이 이겨요).
create or replace function public.vault_newer_wins() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then return null; end if;
  new.server_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists vault_pages_newer on public.vault_pages;
create trigger vault_pages_newer before insert or update on public.vault_pages for each row execute function public.vault_newer_wins();
drop trigger if exists vault_state_newer on public.vault_state;
create trigger vault_state_newer before insert or update on public.vault_state for each row execute function public.vault_newer_wins();

alter table public.vault_pages enable row level security;
alter table public.vault_state enable row level security;
drop policy if exists "vault pages read own" on public.vault_pages;
drop policy if exists "vault pages write subscriber" on public.vault_pages;
drop policy if exists "vault pages update subscriber" on public.vault_pages;
drop policy if exists "vault pages delete own" on public.vault_pages;
create policy "vault pages read own" on public.vault_pages for select to authenticated using (user_id = auth.uid());
create policy "vault pages write subscriber" on public.vault_pages for insert to authenticated with check (user_id = auth.uid() and public.is_subscriber());
create policy "vault pages update subscriber" on public.vault_pages for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_subscriber());
create policy "vault pages delete own" on public.vault_pages for delete to authenticated using (user_id = auth.uid());
drop policy if exists "vault state read own" on public.vault_state;
drop policy if exists "vault state write subscriber" on public.vault_state;
drop policy if exists "vault state update subscriber" on public.vault_state;
drop policy if exists "vault state delete own" on public.vault_state;
create policy "vault state read own" on public.vault_state for select to authenticated using (user_id = auth.uid());
create policy "vault state write subscriber" on public.vault_state for insert to authenticated with check (user_id = auth.uid() and public.is_subscriber());
create policy "vault state update subscriber" on public.vault_state for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_subscriber());
create policy "vault state delete own" on public.vault_state for delete to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.vault_pages, public.vault_state to authenticated;

-- 9) 구독자 사진 저장소(비공개): vault/<계정 id>/<사진 id>. 본인만 보고, 구독 중일 때만 올릴 수 있어요.
insert into storage.buckets (id, name, public, file_size_limit)
values ('vault', 'vault', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = 20971520;

drop policy if exists "vault read own" on storage.objects;
drop policy if exists "vault upload subscriber" on storage.objects;
drop policy if exists "vault update subscriber" on storage.objects;
drop policy if exists "vault delete own" on storage.objects;
create policy "vault read own" on storage.objects for select to authenticated
  using (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "vault upload subscriber" on storage.objects for insert to authenticated
  with check (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text and public.is_subscriber());
create policy "vault update subscriber" on storage.objects for update to authenticated
  using (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text and public.is_subscriber());
create policy "vault delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text);

-- 테스트용: 내 계정을 구독자로 만들기 (아래 이메일을 바꾼 뒤, 이 두 줄만 골라서 실행)
-- insert into public.subscriptions (user_id, active, plan) select id, true, 'test' from auth.users where email = '내이메일@example.com'
--   on conflict (user_id) do update set active = true, current_period_end = null, updated_at = now();

-- 10) 좋아요·댓글: 첫 버전은 구독 없이 로그인한 사람 누구나 남길 수 있어요(지우기는 언제든 내 것만).
--     구독을 시작하면 supabase/subscriptions.sql 의 규칙으로 바꿔요.
drop policy if exists "likes insert own" on public.likes;
create policy "likes insert own" on public.likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "comments insert own" on public.comments;
create policy "comments insert own" on public.comments for insert to authenticated with check (user_id = auth.uid());

-- ===== 신고·차단 (앱스토어 심사 필수) =====

-- 10) 신고: 앱에서는 넣기만 하고, 운영자는 Supabase 대시보드 Table Editor → reports 에서 확인해요.
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('post', 'comment', 'user')),
  target_id text not null,
  author_id text not null,
  reason text not null check (reason in ('spam', 'inappropriate', 'harassment', 'other')),
  status text not null default 'open' check (status in ('open', 'removed', 'dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists reports_open_idx on public.reports (status, created_at);
alter table public.reports enable row level security;
drop policy if exists "reports insert own" on public.reports;
create policy "reports insert own" on public.reports for insert to authenticated with check (reporter_id = auth.uid());
revoke select, update, delete on public.reports from anon, authenticated;
grant insert on public.reports to authenticated;

-- 11) 차단: 내가 차단한 사람 목록. 본인만 보고 바꿔요.
create table if not exists public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id text not null check (blocked_id <> blocker_id::text),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
alter table public.blocks enable row level security;
drop policy if exists "blocks read own" on public.blocks;
drop policy if exists "blocks insert own" on public.blocks;
drop policy if exists "blocks delete own" on public.blocks;
create policy "blocks read own" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "blocks insert own" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "blocks delete own" on public.blocks for delete to authenticated using (blocker_id = auth.uid());
grant select, insert, delete on public.blocks to authenticated;

-- 12) 탈퇴할 때 내가 올린 사진을 찾아 지울 수 있도록, 내 폴더 목록은 내가 볼 수 있어요.
drop policy if exists "media list own" on storage.objects;
create policy "media list own" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
