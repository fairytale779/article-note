-- M1.5 공개 서재 (F7)
-- Supabase 대시보드 > SQL Editor에 통째로 붙여넣고 Run. 여러 번 실행해도 안전함.
--
-- 방문자(로그인 안 한 사람)는 이 보기(view)만 읽을 수 있음.
-- - 한 줄을 남겼고 지우지 않은 글만
-- - 보여줄 칸만 (읽음 여부, 점수, url_key, 지운 시각 등은 빠짐)
-- 원래 articles 표는 지금처럼 본인만 읽고 쓸 수 있음(RLS).

create or replace view public.public_shelf
with (security_invoker = false)  -- 보기 주인 권한으로 읽음: 방문자가 articles 표에 직접 접근하지 않게 하려는 의도된 설정
as
select
  id, url, title, source, author, published, minutes,
  gist, points, apply, why, tags, origin, status,
  line, line_at, created_at
from public.articles
where line <> ''
  and deleted_at is null;

comment on view public.public_shelf is
  '공개 서재(F7): 한 줄을 남긴 글만, 공개해도 되는 칸만. 방문자는 읽기만 가능.';

-- 권한: 읽기만. 쓰기·고치기·지우기는 누구에게도 주지 않음
revoke all on public.public_shelf from public, anon, authenticated;
grant select on public.public_shelf to anon, authenticated;

-- 원래 표는 방문자에게 여전히 막혀 있는지 다시 한번 명시
revoke all on public.articles, public.settings, public.delivery_runs from anon;
