-- M2 링크 요약을 위한 DB 보강
-- Supabase 대시보드 > SQL Editor에 통째로 붙여넣고 Run.
-- 여러 번 실행해도 안전하게 만들었음.

-- 1) 글 상태에 '요약 중(summarizing)' 추가
--    waiting: 본문을 못 읽음(붙여넣기 안내) / summarizing: 요약 중 / ready: 요약 완료 / failed: 요약 실패
alter table public.articles drop constraint if exists articles_status_check;
alter table public.articles
  add constraint articles_status_check check (status in ('waiting', 'summarizing', 'ready', 'failed'));

-- 2) 왜 못 읽었는지(화면 안내용)와 상태가 바뀐 시각(멈춘 요약 찾기용)
alter table public.articles add column if not exists status_note text not null default '';
alter table public.articles add column if not exists status_at timestamptz not null default now();

-- 3) 하루 요약 호출 기록 (하루 상한을 세는 용도)
create table if not exists public.api_calls (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day         date not null default (now() at time zone 'Asia/Seoul')::date,
  kind        text not null default 'summary',
  article_id  uuid references public.articles(id) on delete set null,
  ok          boolean,
  input_tokens  integer,
  output_tokens integer,
  created_at  timestamptz not null default now()
);
create index if not exists api_calls_user_day_idx on public.api_calls (user_id, day);

revoke all on public.api_calls from anon;
grant select, insert, update on public.api_calls to authenticated;
alter table public.api_calls enable row level security;

drop policy if exists "api_calls: own rows" on public.api_calls;
create policy "api_calls: own rows" on public.api_calls
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
