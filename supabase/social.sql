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
