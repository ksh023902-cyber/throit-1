-- supabase/social.sql의 아이디 고유 인덱스 확인: npm run test:sql
\set ON_ERROR_STOP on
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e1'), ('00000000-0000-0000-0000-0000000000e2'), ('00000000-0000-0000-0000-0000000000e3');
insert into public.profiles (id, handle) values ('00000000-0000-0000-0000-0000000000e1', 'my.little.days'), ('00000000-0000-0000-0000-0000000000e2', 'my.little.days'), ('00000000-0000-0000-0000-0000000000e3', '');
update public.profiles set handle = 'Same.Id' where id = '00000000-0000-0000-0000-0000000000e1';
update public.profiles set handle = 'same.id' where id = '00000000-0000-0000-0000-0000000000e1';
do $$ begin
  begin update public.profiles set handle = 'SAME.id' where id = '00000000-0000-0000-0000-0000000000e2';
  exception when unique_violation then return; end;
  raise exception 'duplicate handle was allowed';
end $$;
\echo HANDLES OK
