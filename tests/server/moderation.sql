-- supabase/moderation.sql 확인: npm run test:sql
\set ON_ERROR_STOP on
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000d1'), ('00000000-0000-0000-0000-0000000000d2');
update public.plan_limits set comments_per_month = null, posts_per_month = null;
create or replace function pg_temp.blocked(q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm <> 'throit_blocked_text' then raise exception 'expected throit_blocked_text, got %', sqlerrm; end if; return;
  end;
  raise exception 'should have been blocked: %', q;
end $$;
do $$ declare s text; begin
  foreach s in array array['씨발', '씨.발', E'씨\u200B발', 'ㅅㅂ 진짜', '야 이 병신아', 'FUCK you', 'ｆｕｃｋ', E'좋은 날\nkill yourself'] loop
    if not public.has_blocked_text(s) then raise exception 'not blocked: %', s; end if; end loop;
  foreach s in array array['오늘 다시 발견한 카페', '여행의 시발점', '감염병 신고', '감염병신고 전화', '새끼 고양이', '아저씨 발자국', 'Scunthorpe', 'ㅋㅋㅋ', ''] loop
    if public.has_blocked_text(s) then raise exception 'wrongly blocked: %', s; end if; end loop;
  if public.has_blocked_text(null) then raise exception 'null blocked'; end if;
end $$;
set role authenticated;
set request.uid = '00000000-0000-0000-0000-0000000000d1';
select pg_temp.blocked($$insert into public.comments (post_id, user_id, body) values ('m1', auth.uid(), '씨발')$$);
select pg_temp.blocked($$insert into public.profiles (id, handle, bio) values (auth.uid(), 'me', '병신')$$);
select pg_temp.blocked($$insert into public.posts (id, author_id, page) values ('m1', auth.uid(), '{"title":"씨발"}')$$);
select pg_temp.blocked($$insert into public.posts (id, author_id, page) values ('m1', auth.uid(), '{"title":"a","tags":["씨발"]}')$$);
select pg_temp.blocked($$insert into public.posts (id, author_id, page) values ('m1', auth.uid(), '{"title":"a","elements":[{"text":"씨발"}]}')$$);
select pg_temp.blocked($$insert into public.posts (id, author_id, page) values ('m1', auth.uid(), '{"title":"a","elements":[{"attachment":{"text":"씨발"}}]}')$$);
insert into public.profiles (id, handle, bio) values (auth.uid(), 'me', '안녕');
insert into public.posts (id, author_id, page, hidden) values ('m0', auth.uid(), '{"title":"씨발"}', true);
select pg_temp.blocked($$update public.posts set hidden = false where id = 'm0'$$);
insert into public.posts (id, author_id, page) values ('m1', auth.uid(), '{"title":"a","tags":["b"],"elements":[{"text":"c"},{}]}'), ('m2', auth.uid(), '{}');
set request.uid = '00000000-0000-0000-0000-0000000000d2';
insert into public.comments (post_id, user_id, body) values ('m1', auth.uid(), '좋아요'), ('m2', auth.uid(), '좋아요');
insert into public.likes (post_id, user_id) values ('m1', auth.uid());
-- 다른 사람의 필렛은 지울 수 없어요.
delete from public.posts where id = 'm1';
do $$ begin if not exists (select 1 from public.posts where id = 'm1') then raise exception 'deleted by another user'; end if; end $$;
-- 본인이 지우면 댓글과 좋아요도 사라지고, 다른 필렛의 댓글은 남아요.
set request.uid = '00000000-0000-0000-0000-0000000000d1';
delete from public.posts where id = 'm1';
do $$ begin
  if exists (select 1 from public.posts where id = 'm1') or exists (select 1 from public.comments where post_id = 'm1') or exists (select 1 from public.likes where post_id = 'm1') then raise exception 'left behind'; end if;
  if not exists (select 1 from public.comments where post_id = 'm2') then raise exception 'wrong comments deleted'; end if;
end $$;
reset role;
\echo MODERATION OK
