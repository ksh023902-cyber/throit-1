-- throit 부적절한 표현 막기 + 필렛을 지울 때 댓글·좋아요 정리
-- Supabase 대시보드 → SQL Editor → New query 에 이 파일 전체를 붙여 넣고 Run 을 누르면 돼요(social.sql 다음).
-- 여러 번 실행해도 괜찮아요.

-- 1) 올릴 수 없는 표현. src/lib/moderation.ts와 같은 목록이에요(다르면 npm test가 알려줘요).
create or replace function public.has_blocked_text(txt text) returns boolean
language sql immutable set search_path = '' as $fn$
  select lower(normalize(regexp_replace(coalesce(txt, ''), '[\u200B-\u200D\u2060\uFEFF]', '', 'g'), NFKC)) ~ normalize(array_to_string(array[
    '(씨[^가-힣a-z\s]{0,3}[발팔](?!라))',
    '((^|[^가-힣])시[^가-힣a-z\s]{0,3}발(?!점|역|택시|지|하|되|표))',
    '((^|[^가-힣]|개)병[^가-힣a-z\s]{0,3}신(?!고|속|체))',
    '(지[^가-힣a-z\s]{0,3}랄)',
    '(개[^가-힣a-z\s]{0,3}새[^가-힣a-z\s]{0,3}끼)',
    '(좆)',
    '(씹(새|년|놈|창))',
    '(미친년)',
    '(느금마)',
    '(니애미)',
    '((^|[^가-힣])(창녀|야동|섹파))',
    '(조건만남)',
    '([ㅅㅆ]ㅂ)',
    '(ㅂㅅ)',
    '(ㅄ)',
    '(짱깨)',
    '(쪽바리)',
    '(깜둥이)',
    '(김치녀)',
    '(한남충)',
    '(맘충)',
    '(틀딱)',
    '(자살해라)',
    '(죽여\s?버(린다|릴))',
    '(나가\s?(죽어|뒤져)라)',
    '((^|[^a-z0-9])(mother)?f[u*@v]c?k(s|ed|er|ers|ing|in|you|off|face)?([^a-z0-9]|$))',
    '((^|[^a-z0-9])n[i1]gg(er|a)s?([^a-z0-9]|$))',
    '((^|[^a-z0-9])(faggot|cunt|kike|retard|whore|slut|bitch)(s|es)?([^a-z0-9]|$))',
    '((^|[^a-z0-9])(kys|kill\s+(yourself|urself))([^a-z0-9]|$))',
    '((^|[^a-z0-9])(pornhub|child\s?porn)([^a-z0-9]|$))'
  ], '|'), NFKC);
$fn$;

-- 2) 댓글, 공개 필렛, 프로필을 저장하기 전에 확인해요. 숨긴 필렛은 남에게 보이지 않으니 그대로 둬요.
create or replace function public.reject_blocked_text() returns trigger
language plpgsql set search_path = '' as $$
declare txt text;
begin
  if tg_table_name = 'comments' then txt := new.body;
  elsif tg_table_name = 'profiles' then txt := concat_ws(E'\n', new.handle, new.bio);
  elsif new.hidden then return new;
  else
    select string_agg(v #>> '{}', E'\n') into txt from (
      select new.page->'title' as v union all select new.page->'body'
      union all select jsonb_path_query(new.page, '$.tags[*]')
      union all select jsonb_path_query(new.page, '$.elements[*].text')
      union all select jsonb_path_query(new.page, '$.elements[*].attachment.text')) x;
  end if;
  if public.has_blocked_text(txt) then raise exception 'throit_blocked_text' using errcode = 'P0001'; end if;
  return new;
end $$;
drop trigger if exists comments_blocked_text on public.comments;
create trigger comments_blocked_text before insert or update on public.comments for each row execute function public.reject_blocked_text();
drop trigger if exists posts_blocked_text on public.posts;
create trigger posts_blocked_text before insert or update on public.posts for each row execute function public.reject_blocked_text();
drop trigger if exists profiles_blocked_text on public.profiles;
create trigger profiles_blocked_text before insert or update on public.profiles for each row execute function public.reject_blocked_text();

-- 3) 필렛을 지우면 거기에 달린 댓글과 좋아요도 지워요.
create or replace function public.clean_deleted_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.comments where post_id = old.id;
  delete from public.likes where post_id = old.id;
  return null;
end $$;
revoke execute on function public.clean_deleted_post() from public, anon, authenticated;
drop trigger if exists posts_clean_deleted on public.posts;
create trigger posts_clean_deleted after delete on public.posts for each row execute function public.clean_deleted_post();
