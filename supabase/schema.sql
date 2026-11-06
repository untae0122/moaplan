-- 모아플랜 프로토타입 · Supabase 스키마
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여 넣고 Run 하세요. 여러 번 실행해도 안전해요.

-- 1) 사용자별 상태 (재무 프로필·성향·목표·설계도 버전·체크인·포인트·질문 기록을 한 행에 JSON으로)
create table if not exists public.user_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  nick       text,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.user_state enable row level security;
drop policy if exists "state_select_own" on public.user_state;
drop policy if exists "state_insert_own" on public.user_state;
drop policy if exists "state_update_own" on public.user_state;
drop policy if exists "state_delete_own" on public.user_state;
create policy "state_select_own" on public.user_state for select to authenticated using (auth.uid() = user_id);
create policy "state_insert_own" on public.user_state for insert to authenticated with check (auth.uid() = user_id);
create policy "state_update_own" on public.user_state for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "state_delete_own" on public.user_state for delete to authenticated using (auth.uid() = user_id);

-- 2) 사용 기록 (RQ-13). 가입 전 방문·무료 진단은 익명 id로만 남는다. 브라우저는 쓰기만 가능, 읽기는 팀(대시보드)만.
create table if not exists public.events (
  id          bigint generated always as identity primary key,
  user_id     uuid references auth.users(id) on delete set null,
  anon_id     text,
  name        text not null,
  props       jsonb not null default '{}'::jsonb,
  client_time timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists events_name_idx on public.events (name);
create index if not exists events_user_idx on public.events (user_id);
alter table public.events enable row level security;
drop policy if exists "events_insert" on public.events;
create policy "events_insert" on public.events for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());

-- 3) 의견 보내기
create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users(id) on delete set null,
  anon_id    text,
  content    text not null check (char_length(content) <= 2000),
  screen     text,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
drop policy if exists "feedback_insert" on public.feedback;
create policy "feedback_insert" on public.feedback for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());

-- 4) 팀 전용 보기 (API로는 열리지 않는 team 스키마). SQL Editor 에서 select * from team.v_funnel; 처럼 봐요.
create schema if not exists team;
revoke all on schema team from anon, authenticated;

-- 퍼널: 방문 → 무료 진단 → 가입 → 미리보기 → 받기 클릭 → 받기 완료 → 재방문
create or replace view team.v_funnel as
select step, name, people from (
  values (1,'visit'),(2,'free_diag_used'),(3,'signup'),(4,'profile_done'),(5,'risk_done'),(6,'preview_viewed'),
         (7,'purchase_clicked'),(8,'purchase_completed'),(9,'blueprint_viewed'),(10,'checkin_done'),(11,'ai_asked'),(12,'return_visit')
) as s(step, name)
left join lateral (
  select count(distinct coalesce(e.user_id::text, e.anon_id)) as people from public.events e where e.name = s.name
) c on true
order by step;

-- 이벤트별 전체 집계
create or replace view team.v_events as
select name, count(*) as events, count(distinct coalesce(user_id::text, anon_id)) as people, min(created_at) as first_at, max(created_at) as last_at
from public.events group by name order by people desc;

-- 사용자 요약
create or replace view team.v_users as
select s.email, s.nick, s.created_at, s.updated_at,
  case (s.data->'risk'->>'typeIndex')::int when 0 then '안정형' when 1 then '안정추구형' when 2 then '위험중립형' when 3 then '적극투자형' when 4 then '공격투자형' end as risk_type,
  (s.data->'risk'->>'chosen')::boolean as risk_chosen_manually,
  s.data->'goal'->>'name' as goal,
  (select count(*) from jsonb_array_elements(coalesce(s.data->'blueprints','[]'::jsonb)) b where b->>'version' is not null) as blueprint_versions,
  jsonb_array_length(coalesce(s.data->'checkins','[]'::jsonb)) as checkins,
  (select count(*) from jsonb_array_elements(coalesce(s.data->'messages','[]'::jsonb)) m where m->>'role' = 'user') as ai_questions,
  (select coalesce(sum((p->>'delta')::int),0) from jsonb_array_elements(coalesce(s.data->'points','[]'::jsonb)) p) as points
from public.user_state s order by s.created_at;

-- 받기(구매 의향) 기록과 취소 사유 (H3)
create or replace view team.v_purchases as
select s.email, p->>'status' as status, p->>'cancel_reason' as cancel_reason, to_timestamp((p->>'at')::bigint / 1000) as at
from public.user_state s, jsonb_array_elements(coalesce(s.data->'purchases','[]'::jsonb)) p order by at;

-- 설계도 설문 (이해도·신뢰도·1,000원 지불 의향, 1~5점)
create or replace view team.v_surveys as
select s.email, e.key as version,
  (e.value->'a'->>'understand')::int as understand,
  (e.value->'a'->>'trust')::int as trust,
  (e.value->'a'->>'value')::int as pay_1000
from public.user_state s, jsonb_each(coalesce(s.data->'surveys','{}'::jsonb)) e
where (e.value->>'done')::boolean is true;

-- 의견
create or replace view team.v_feedback as
select f.created_at, coalesce(s.email, '(익명)') as email, f.screen, f.content
from public.feedback f left join public.user_state s on s.user_id = f.user_id order by f.created_at desc;
