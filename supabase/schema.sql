-- 한 줄 서재 DB 구조 (M1)
-- Supabase 대시보드 > SQL Editor에 통째로 붙여넣고 Run.
-- 여러 번 실행해도 안전하게 만들었음.

-- ─────────────────────────────────────────────
-- articles: 글 한 편
-- ─────────────────────────────────────────────
create table if not exists public.articles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,

  url         text,                      -- 원문 주소. 본문만 붙여넣은 글은 비어 있을 수 있음
  url_key     text,                      -- 중복 확인용 정리된 주소(utm_* 등 제거)

  title       text not null default '',
  source      text not null default '',  -- 매체
  author      text not null default '',
  published   date,                      -- 발행일
  minutes     integer check (minutes is null or minutes >= 0),  -- 읽는 시간(분)

  gist        text not null default '',  -- 주장 한 문장
  points      text[] not null default '{}',  -- 핵심 3~5개
  apply       text[] not null default '{}',  -- 내 일에 써먹기 1~2개
  why         text not null default '',  -- 고른 이유(배달 글만)
  tags        text[] not null default '{}',

  origin      text not null default 'link'    check (origin in ('delivery', 'link')),
  status      text not null default 'waiting' check (status in ('waiting', 'ready', 'failed')),
  score       jsonb,                     -- 항목별 점수. 화면에는 노출하지 않음

  read        boolean not null default false,
  line        text not null default '' check (char_length(line) <= 200),  -- 나만의 한 줄
  line_at     timestamptz,

  created_at  timestamptz not null default now(),
  deleted_at  timestamptz                -- 삭제는 표시만 함(되돌리기·취향 반영용)
);

-- url_key는 유일. 비어 있는 글(본문만 붙여넣은 글)은 여러 개 있어도 됨
create unique index if not exists articles_url_key_unique
  on public.articles (url_key) where url_key is not null;

create index if not exists articles_user_created_idx
  on public.articles (user_id, created_at desc);

-- ─────────────────────────────────────────────
-- settings: 배달 설정(사용자당 1줄)
-- ─────────────────────────────────────────────
create table if not exists public.settings (
  user_id     uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  topics      text not null default '',
  avoid       text not null default '',
  count       integer not null default 3 check (count between 1 and 5),
  time        time not null default '07:50',   -- Asia/Seoul 기준
  updated_at  timestamptz not null default now()
);

-- ─────────────────────────────────────────────
-- delivery_runs: 자동 배달 실행 기록(M3에서 사용)
-- ─────────────────────────────────────────────
create table if not exists public.delivery_runs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  run_date     date not null unique,      -- 배달 날짜(하루 1번)
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  candidates   integer not null default 0,  -- 후보 수
  delivered    integer not null default 0,  -- 배달 수
  result       text not null default 'running' check (result in ('running', 'success', 'partial', 'empty', 'failed')),
  error        text
);

-- ─────────────────────────────────────────────
-- API 접근 권한: 로그인한 사용자만. 로그인 전(anon)에는 아무것도 못 함
-- (프로젝트 생성 시 "자동 부여" 설정과 상관없이 같은 결과가 나오도록 명시함)
-- ─────────────────────────────────────────────
revoke all on public.articles, public.settings, public.delivery_runs from anon;
grant select, insert, update, delete on public.articles, public.settings to authenticated;
grant select on public.delivery_runs to authenticated;

-- ─────────────────────────────────────────────
-- 접근 규칙(RLS): 로그인한 본인 데이터만 읽고 쓸 수 있음
-- ─────────────────────────────────────────────
alter table public.articles      enable row level security;
alter table public.settings      enable row level security;
alter table public.delivery_runs enable row level security;

drop policy if exists "articles: own rows" on public.articles;
create policy "articles: own rows" on public.articles
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "settings: own row" on public.settings;
create policy "settings: own row" on public.settings
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 실행 기록은 화면에서 읽기만 함. 쓰기는 서버(관리자 키)만 함
drop policy if exists "delivery_runs: read own" on public.delivery_runs;
create policy "delivery_runs: read own" on public.delivery_runs
  for select to authenticated
  using (user_id = auth.uid());
