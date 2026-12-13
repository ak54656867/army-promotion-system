-- ==============================================================================
-- 육군인사참모부 진급 심의 및 웹 AI 구술 면접 통합 시스템
-- Supabase PostgreSQL 스키마 및 RLS(Row Level Security) 정책
-- ==============================================================================

-- 0. 필수 확장 기능
create extension if not exists "pgcrypto";

-- 1. 도메인 열거형 (ENUM)
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum (
      'liaison',          -- 육군연락망
      'applicant',        -- 진급신청자
      'commander',        -- 부대장
      'chief_of_staff',   -- 참모장
      'reviewer',         -- legacy 심의관
      'director',         -- legacy 처장
      'personnel_review_officer', -- 인사심의담당관
      'personnel_review_chief',   -- 인사심의처장
      'department_head'   -- 인사참모부장
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'promotion_status') then
    create type public.promotion_status as enum (
      'WHITELISTED',                  -- 대상자 등록(1차 제출 권한 열림)
      'STAGE1_SUBMITTED',             -- 1차 서류 제출 완료
      'STAGE1_REVIEWING',             -- 1차 검토 및 지휘관 의견/채점 진행 중
      'STAGE1_FAILED',                -- 1차 탈락 (35점 미만)
      'STAGE2_INTERVIEW_PENDING',     -- 1차 통과 / 2차 AI 구술 면접 대기
      'STAGE2_INTERVIEW_IN_PROGRESS', -- 2차 AI 구술 면접 진행 중
      'STAGE2_REVIEW_PENDING',        -- 2차 면접 종료 / 심의관 최종 채점 대기
      'STAGE2_FAILED',                -- 2차 AI 평가 미통과
      'FINAL_APPROVAL_PENDING',       -- 최종 심의 점수 확정 / 처장·부장 인가 대기
      'APPROVED',                     -- 최종 인가 승인
      'REJECTED'                      -- 최종 반려
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'interview_status') then
    create type public.interview_status as enum (
      'NOT_STARTED',
      'IN_PROGRESS',
      'COMPLETED',
      'TERMINATED'
    );
  end if;
end $$;

-- 2. 사용자 프로필 (auth.users 확장)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  display_name text not null,
  role public.user_role not null default 'applicant',
  unit_name text not null default '미지정',
  current_rank text not null default '대위',
  roblox_nickname text,
  discord_username text,
  discord_id text unique,
  account_access_enabled boolean not null default true,
  promotion_access_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_unit on public.profiles(unit_name);
create index if not exists idx_profiles_discord_id on public.profiles(discord_id);

-- 3. 진급 대상자 화이트리스트 (육군연락망 등록)
create table if not exists public.promotion_whitelists (
  id uuid primary key default gen_random_uuid(),
  cycle_name text not null default '2026년 하반기 정기 진급심의',
  roblox_nickname text not null,
  discord_username text not null,
  discord_id text not null,
  current_rank text not null,
  target_rank text not null,
  unit_name text not null,
  applicant_profile_id uuid references public.profiles(id) on delete set null,
  is_active boolean not null default true,
  registered_by uuid references public.profiles(id) on delete set null,
  registered_by_name text not null,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_whitelist_cycle_discord unique (cycle_name, discord_id)
);

create index if not exists idx_whitelist_discord_id on public.promotion_whitelists(discord_id);
create index if not exists idx_whitelist_unit on public.promotion_whitelists(unit_name);

-- 4. 진급 심의 신청서 및 통합 평가 테이블
create table if not exists public.promotion_applications (
  id uuid primary key default gen_random_uuid(),
  document_number text unique not null,
  whitelist_id uuid not null unique references public.promotion_whitelists(id) on delete cascade,
  applicant_profile_id uuid references public.profiles(id) on delete set null,
  cycle_name text not null,
  status public.promotion_status not null default 'WHITELISTED',

  -- 인적사항 및 신청사항
  roblox_nickname text not null,
  discord_username text not null,
  discord_id text not null,
  service_number text not null default '',
  enlistment_date text not null default '',
  current_rank text not null,
  target_rank text not null,
  unit_name text not null,
  current_position text not null default '',

  -- 복무정보 및 1차 서술 항목
  time_in_grade text not null default '',
  service_history_summary text not null default '',
  commendations_summary text not null default '',
  promotion_reason text not null default '',
  duty_performance_history text not null default '',
  post_transfer_achievements text not null default '',
  evidence_links jsonb not null default '[]'::jsonb,
  submitted_at timestamptz,

  -- 지휘관(부대장/참모장) 종합 의견 (10점)
  commander_opinion_text text not null default '',
  commander_opinion_score numeric(4,1) check (commander_opinion_score >= 0 and commander_opinion_score <= 10),
  commander_actor_id uuid references public.profiles(id) on delete set null,
  commander_actor_name text,
  commander_actor_role public.user_role,
  commander_updated_at timestamptz,

  -- 1차 평가 점수 (총 50점, 35점 이상 2차 진출)
  discipline_record_notes text not null default '',
  score_discipline numeric(4,1) check (score_discipline >= 0 and score_discipline <= 5),
  score_reason numeric(4,1) check (score_reason >= 0 and score_reason <= 10),
  score_duty_history numeric(4,1) check (score_duty_history >= 0 and score_duty_history <= 10),
  score_achievements numeric(4,1) check (score_achievements >= 0 and score_achievements <= 15),
  stage1_total numeric(5,1) generated always as (
    coalesce(score_discipline, 0) +
    coalesce(score_reason, 0) +
    coalesce(score_duty_history, 0) +
    coalesce(score_achievements, 0) +
    coalesce(commander_opinion_score, 0)
  ) stored,
  stage1_reviewer_comment text not null default '',
  stage1_ai_draft jsonb,
  stage1_evaluated_by uuid references public.profiles(id) on delete set null,
  stage1_evaluated_by_name text,
  stage1_evaluated_at timestamptz,

  -- 2차 평가 최종 점수 (총 50점)
  stage2_final_score numeric(5,1) check (stage2_final_score >= 0 and stage2_final_score <= 50),
  stage2_reviewer_comment text not null default '',
  stage2_finalized_by uuid references public.profiles(id) on delete set null,
  stage2_finalized_by_name text,
  stage2_finalized_at timestamptz,

  -- 최종 인가 (처장/부장)
  final_decision text check (final_decision in ('APPROVED', 'REJECTED')),
  final_decision_comment text not null default '',
  final_decided_by uuid references public.profiles(id) on delete set null,
  final_decided_by_name text,
  final_decided_by_role public.user_role,
  final_decided_at timestamptz,
  approval_serial text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_applications_status on public.promotion_applications(status);
create index if not exists idx_applications_unit on public.promotion_applications(unit_name);
create index if not exists idx_applications_discord_id on public.promotion_applications(discord_id);

-- 5. 2차 웹 AI 구술 면접 세션
create table if not exists public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.promotion_applications(id) on delete cascade,
  status public.interview_status not null default 'NOT_STARTED',
  current_question_index integer not null default 0,
  total_questions integer not null default 4,
  question_time_limit_sec integer not null default 120,
  questions_plan jsonb not null default '[]'::jsonb,

  -- 부정행위 방지 로깅
  paste_block_count integer not null default 0,
  tab_switch_count integer not null default 0,
  integrity_events jsonb not null default '[]'::jsonb,

  -- AI 채점 초안 (50점 만점)
  ai_draft_score numeric(5,1) check (ai_draft_score >= 0 and ai_draft_score <= 50),
  ai_draft_breakdown jsonb,
  ai_draft_summary text,

  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. 2차 AI 구술 면접 대화 로그
create table if not exists public.interview_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.interview_sessions(id) on delete cascade,
  question_index integer not null,
  sender text not null check (sender in ('ai', 'applicant', 'system')),
  message_type text not null default 'answer' check (message_type in ('question', 'followup', 'answer', 'system')),
  content text not null,
  elapsed_seconds integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_interview_messages_session on public.interview_messages(session_id, created_at);

-- 7. 감사 로그 (점수 수정, 상태 변경, 최종 인가 등 불변 기록)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text not null,
  actor_role public.user_role not null,
  target_type text not null,
  target_id text not null,
  action text not null,
  summary text not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_target on public.audit_logs(target_type, target_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);

-- 8. updated_at 자동 갱신 트리거
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_whitelist_updated_at on public.promotion_whitelists;
create trigger trg_whitelist_updated_at
  before update on public.promotion_whitelists
  for each row execute function public.set_updated_at();

drop trigger if exists trg_applications_updated_at on public.promotion_applications;
create trigger trg_applications_updated_at
  before update on public.promotion_applications
  for each row execute function public.set_updated_at();

drop trigger if exists trg_interview_sessions_updated_at on public.interview_sessions;
create trigger trg_interview_sessions_updated_at
  before update on public.interview_sessions
  for each row execute function public.set_updated_at();

-- 8-A. 심의관별 2차 독립 채점 기록
create table if not exists public.stage2_reviewer_scores (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.promotion_applications(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  reviewer_name text not null,
  reviewer_role public.user_role not null,
  question_scores jsonb not null,
  total_score numeric(5,1) not null check (total_score >= 0 and total_score <= 50),
  comment text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_stage2_review_application_reviewer unique (application_id, reviewer_id)
);
create index if not exists idx_stage2_reviewer_scores_application on public.stage2_reviewer_scores(application_id);
alter table public.stage2_reviewer_scores enable row level security;
revoke all on public.stage2_reviewer_scores from anon, authenticated;
grant all on public.stage2_reviewer_scores to service_role;

-- 9. RLS 헬퍼 함수 (현재 인증 사용자의 역할·소속부대·디스코드 ID 조회)
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_unit()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select unit_name from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_discord_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select discord_id from public.profiles where id = auth.uid();
$$;

-- 10. Row Level Security (RLS) 활성화
alter table public.profiles enable row level security;
alter table public.promotion_whitelists enable row level security;
alter table public.promotion_applications enable row level security;
alter table public.interview_sessions enable row level security;
alter table public.interview_messages enable row level security;
alter table public.audit_logs enable row level security;

drop trigger if exists trg_stage2_reviewer_scores_updated_at on public.stage2_reviewer_scores;
create trigger trg_stage2_reviewer_scores_updated_at
  before update on public.stage2_reviewer_scores
  for each row execute function public.set_updated_at();

-- [profiles 정책]
drop policy if exists "profiles_self_or_staff_select" on public.profiles;
create policy "profiles_self_or_staff_select"
  on public.profiles for select
  using (
    id = auth.uid()
    or public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
    or (
      public.current_user_role() in ('commander', 'chief_of_staff')
      and unit_name = public.current_user_unit()
    )
  );

-- Profile identity, rank, unit and role fields are server-managed.
drop policy if exists "profiles_self_update" on public.profiles;

-- [promotion_whitelists 정책]
-- 육군연락망·심의관·처장·부장은 전체 열람, 부대장/참모장은 소속 부대만, 신청자는 본인 화이트리스트만
drop policy if exists "whitelist_role_scoped_select" on public.promotion_whitelists;
create policy "whitelist_role_scoped_select"
  on public.promotion_whitelists for select
  using (
    public.current_user_role() in ('liaison', 'reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
    or (
      public.current_user_role() in ('commander', 'chief_of_staff')
      and unit_name = public.current_user_unit()
    )
    or (
      public.current_user_role() = 'applicant'
      and (
        applicant_profile_id = auth.uid()
        or discord_id = public.current_user_discord_id()
      )
    )
  );

-- Whitelist writes are handled by server API routes using the service role.
drop policy if exists "whitelist_liaison_insert" on public.promotion_whitelists;
drop policy if exists "whitelist_liaison_update" on public.promotion_whitelists;

-- [promotion_applications 정책]
drop policy if exists "applications_role_scoped_select" on public.promotion_applications;
create policy "applications_role_scoped_select"
  on public.promotion_applications for select
  using (
    public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
    or (
      public.current_user_role() in ('commander', 'chief_of_staff')
      and unit_name = public.current_user_unit()
    )
    or (
      public.current_user_role() = 'applicant'
      and (
        applicant_profile_id = auth.uid()
        or discord_id = public.current_user_discord_id()
      )
    )
  );

-- Application identity, scores and workflow state are server-managed.
drop policy if exists "applications_applicant_update" on public.promotion_applications;
drop policy if exists "applications_commander_unit_update" on public.promotion_applications;
drop policy if exists "applications_board_update" on public.promotion_applications;

-- [interview_sessions 정책]
drop policy if exists "interview_sessions_select" on public.interview_sessions;
create policy "interview_sessions_select"
  on public.interview_sessions for select
  using (
    public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
    or exists (
      select 1 from public.promotion_applications a
      where a.id = interview_sessions.application_id
        and (
          a.applicant_profile_id = auth.uid()
          or a.discord_id = public.current_user_discord_id()
        )
    )
  );

-- Interview session writes are server-managed.
drop policy if exists "interview_sessions_applicant_or_board_write" on public.interview_sessions;

-- [interview_messages 정책]
drop policy if exists "interview_messages_select" on public.interview_messages;
create policy "interview_messages_select"
  on public.interview_messages for select
  using (
    public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
    or exists (
      select 1
      from public.interview_sessions s
      join public.promotion_applications a on a.id = s.application_id
      where s.id = interview_messages.session_id
        and (
          a.applicant_profile_id = auth.uid()
          or a.discord_id = public.current_user_discord_id()
        )
    )
  );

-- Transcript writes are server-managed.
drop policy if exists "interview_messages_insert" on public.interview_messages;

-- [audit_logs 정책]
-- 감사 로그는 심의관·처장·부장만 조회 가능, 수정/삭제 불가(Append-only)
drop policy if exists "audit_logs_read_authorized" on public.audit_logs;
create policy "audit_logs_read_authorized"
  on public.audit_logs for select
  using (public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head'));

-- Audit writes are server-managed and append-only.
drop policy if exists "audit_logs_insert_authenticated" on public.audit_logs;


-- 2026-12-14 security hardening: enforce account and promotion access in RLS.
-- This migration changes access policies only; it does not delete or rewrite user data.

create or replace function public.current_user_account_access_enabled()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.account_access_enabled from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

create or replace function public.current_user_promotion_access_enabled()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select p.account_access_enabled and p.promotion_access_enabled
      from public.profiles p
      where p.id = auth.uid()
    ),
    false
  );
$$;

revoke all on function public.current_user_account_access_enabled() from public, anon;
revoke all on function public.current_user_promotion_access_enabled() from public, anon;
grant execute on function public.current_user_account_access_enabled() to authenticated, service_role;
grant execute on function public.current_user_promotion_access_enabled() to authenticated, service_role;

-- Profiles: even self-read is disabled after full account access revocation.
drop policy if exists "profiles_self_or_staff_select" on public.profiles;
create policy "profiles_self_or_staff_select"
  on public.profiles for select
  using (
    public.current_user_account_access_enabled()
    and (
      id = auth.uid()
      or public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
      or (
        public.current_user_role() in ('commander', 'chief_of_staff')
        and unit_name = public.current_user_unit()
      )
    )
  );

-- Whitelist: applicants must retain both account access and promotion access.
drop policy if exists "whitelist_role_scoped_select" on public.promotion_whitelists;
create policy "whitelist_role_scoped_select"
  on public.promotion_whitelists for select
  using (
    public.current_user_account_access_enabled()
    and (
      public.current_user_role() in ('liaison', 'reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
      or (
        public.current_user_role() in ('commander', 'chief_of_staff')
        and unit_name = public.current_user_unit()
      )
      or (
        public.current_user_role() = 'applicant'
        and public.current_user_promotion_access_enabled()
        and (
          applicant_profile_id = auth.uid()
          or discord_id = public.current_user_discord_id()
        )
      )
    )
  );

-- Applications: prevent direct Supabase REST reads after either access flag is revoked.
drop policy if exists "applications_role_scoped_select" on public.promotion_applications;
create policy "applications_role_scoped_select"
  on public.promotion_applications for select
  using (
    public.current_user_account_access_enabled()
    and (
      public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
      or (
        public.current_user_role() in ('commander', 'chief_of_staff')
        and unit_name = public.current_user_unit()
      )
      or (
        public.current_user_role() = 'applicant'
        and public.current_user_promotion_access_enabled()
        and (
          applicant_profile_id = auth.uid()
          or discord_id = public.current_user_discord_id()
        )
      )
    )
  );

-- Interview sessions: applicant reads require active account and promotion access.
drop policy if exists "interview_sessions_select" on public.interview_sessions;
create policy "interview_sessions_select"
  on public.interview_sessions for select
  using (
    public.current_user_account_access_enabled()
    and (
      public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
      or (
        public.current_user_role() = 'applicant'
        and public.current_user_promotion_access_enabled()
        and exists (
          select 1
          from public.promotion_applications a
          where a.id = interview_sessions.application_id
            and (
              a.applicant_profile_id = auth.uid()
              or a.discord_id = public.current_user_discord_id()
            )
        )
      )
    )
  );

-- Interview transcripts use the same applicant access boundary as their sessions.
drop policy if exists "interview_messages_select" on public.interview_messages;
create policy "interview_messages_select"
  on public.interview_messages for select
  using (
    public.current_user_account_access_enabled()
    and (
      public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
      or (
        public.current_user_role() = 'applicant'
        and public.current_user_promotion_access_enabled()
        and exists (
          select 1
          from public.interview_sessions s
          join public.promotion_applications a on a.id = s.application_id
          where s.id = interview_messages.session_id
            and (
              a.applicant_profile_id = auth.uid()
              or a.discord_id = public.current_user_discord_id()
            )
        )
      )
    )
  );

-- Audit logs remain readable only by active authorized personnel.
drop policy if exists "audit_logs_read_authorized" on public.audit_logs;
create policy "audit_logs_read_authorized"
  on public.audit_logs for select
  using (
    public.current_user_account_access_enabled()
    and public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
  );
