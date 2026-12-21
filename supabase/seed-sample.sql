-- M1 확인용 예시 글 6편.
-- 실제 글이 아님. 화면 확인용으로만 쓰고 M2 시작 전에 아래 "지우기"를 실행할 것.
-- 로그인해서 계정이 만들어진 뒤에 SQL Editor에서 Run.
-- 모든 예시 글은 url이 https://example.com/sample- 로 시작함.

insert into public.articles
  (user_id, url, url_key, title, source, author, published, minutes, gist, points, apply, why, tags, origin, status, score, created_at)
select u.id, v.url, v.url, v.title, v.source, v.author, v.published::date, v.minutes, v.gist, v.points, v.apply, v.why, v.tags, v.origin, v.status, v.score::jsonb, v.created_at
from (select id from auth.users order by created_at limit 1) u,
(values
  ('https://example.com/sample-1', '[예시] AI 기능 기획서에 실패 상황을 먼저 적어야 하는 이유', '예시 매체 A', '예시 저자', '2026-12-18', 7,
   'AI 기능은 잘 될 때보다 틀릴 때의 화면을 먼저 설계해야 신뢰를 얻음.',
   array['AI 답은 확률이라 틀리는 경우가 반드시 생김','틀린 답을 고치는 흐름이 없으면 사용자가 기능 자체를 버림','기획서에 실패 유형과 대응 화면을 표로 정리하면 개발·디자인 논의가 빨라짐'],
   array['다음 AI 기능 기획서에 "틀렸을 때" 화면 칸을 추가함'],
   '실무 기획서에 바로 옮길 수 있는 표가 있어서 골랐어요.',
   array['AI 기획','예시'], 'delivery', 'ready', '{"topic":40,"practical":22,"source":14,"fresh":15}', now()),
  ('https://example.com/sample-2', '[예시] 프롬프트보다 평가 기준을 먼저 정하는 팀', '예시 매체 B', '', '2026-12-15', 5,
   '좋은 AI 제품 팀은 프롬프트를 고치기 전에 무엇이 좋은 답인지부터 합의함.',
   array['평가 기준 없이 프롬프트를 고치면 개선인지 아닌지 알 수 없음','실제 사용자 질문 20~30개로 시작해도 충분함','기획자가 기준 문서를 맡으면 논의가 짧아짐'],
   array['맡은 AI 기능에 좋은 답·나쁜 답 예시 10개를 만들어 봄','기준 문서를 기획서 부록으로 붙임'],
   'AI 기획에서 기획자가 맡을 역할이 분명하게 보여서 골랐어요.',
   array['AI 기획','평가','예시'], 'delivery', 'ready', '{"topic":40,"practical":20,"source":12,"fresh":15}', now() - interval '1 minute'),
  ('https://example.com/sample-3', '[예시] 빈 화면 하나가 첫 사용 경험을 바꾼 사례', '예시 매체 C', '예시 저자', '2026-11-30', 4,
   '처음 쓰는 사람이 보는 빈 화면에 다음 행동을 하나만 안내하면 이탈이 줄어듦.',
   array['빈 화면은 오류가 아니라 첫 안내 기회임','할 수 있는 일을 여러 개 나열하면 아무것도 하지 않음','다음 행동 하나와 예시 하나면 충분함'],
   array['담당 서비스의 빈 화면 문구를 모아 점검함'],
   '시야를 넓히는 UX 글로 골랐어요.',
   array['UX','예시'], 'delivery', 'ready', '{"topic":15,"practical":20,"source":12,"fresh":8}', now() - interval '1 day'),
  ('https://example.com/sample-4', '[예시] 회의록 요약 AI를 6개월 써본 기록', '예시 블로그', '', '2026-12-02', 6,
   '요약 AI는 회의를 대신하지 못하지만 결정 사항을 남기는 습관은 확실히 바꿈.',
   array['요약 품질보다 결정 사항 표시 기능이 더 쓸모 있었음','액션 아이템의 담당자는 사람이 다시 확인해야 함','팀이 회의 끝에 결정을 소리 내어 말하는 습관이 생김'],
   array['회의 끝 5분에 결정 사항 읽기를 시도함'],
   '',
   array['AI 활용','회의','예시'], 'link', 'ready', null, now() - interval '2 days'),
  ('https://example.com/sample-5', '[예시] 기획자를 위한 지표 설계 입문', '예시 매체 D', '예시 저자', '2026-10-20', 9,
   '지표는 많이 보는 것보다 결정을 바꾸는 지표 하나를 정하는 것이 중요함.',
   array['지표마다 이 숫자가 바뀌면 무엇을 할지 미리 정해야 함','허영 지표는 보기 좋지만 결정을 바꾸지 않음','측정 기간과 비교 대상을 함께 적어야 해석이 흔들리지 않음','처음엔 지표 3개 이하로 시작함'],
   array['다음 기획서 성공 지표 옆에 "바뀌면 할 일" 칸을 추가함'],
   '',
   array['기획','지표','예시'], 'link', 'ready', null, now() - interval '2 days 1 hour'),
  ('https://example.com/sample-6', 'https://example.com/sample-6', 'example.com', '', null, null,
   '', '{}', '{}', '', '{}', 'link', 'waiting', null, now() - interval '3 days')
) as v(url, title, source, author, published, minutes, gist, points, apply, why, tags, origin, status, score, created_at)
on conflict do nothing;

-- ─────────────────────────────────────────────
-- 지우기: 예시 글을 모두 완전히 지움 (M2 시작 전에 실행)
-- ─────────────────────────────────────────────
-- delete from public.articles where url like 'https://example.com/sample-%';
