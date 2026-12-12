-- Stage 2 rubric: four questions, 10 points each (40 total).
-- Historical scores are preserved. NOT VALID applies the new range to new/updated rows.
create table if not exists public.stage2_reviewer_scores (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.promotion_applications(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  reviewer_name text not null,
  reviewer_role public.user_role not null,
  question_scores jsonb not null,
  total_score numeric(5,1) not null check (total_score >= 0 and total_score <= 40),
  comment text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_stage2_review_application_reviewer unique (application_id, reviewer_id)
);
create index if not exists idx_stage2_reviewer_scores_application on public.stage2_reviewer_scores(application_id);
alter table public.stage2_reviewer_scores enable row level security;
revoke all on public.stage2_reviewer_scores from anon, authenticated;
grant all on public.stage2_reviewer_scores to service_role;

alter table public.promotion_applications
  drop constraint if exists promotion_applications_stage2_final_score_check;
alter table public.promotion_applications
  add constraint promotion_applications_stage2_final_score_check
  check (stage2_final_score >= 0 and stage2_final_score <= 40) not valid;

alter table public.interview_sessions
  drop constraint if exists interview_sessions_ai_draft_score_check;
alter table public.interview_sessions
  add constraint interview_sessions_ai_draft_score_check
  check (ai_draft_score >= 0 and ai_draft_score <= 40) not valid;

alter table public.stage2_reviewer_scores
  drop constraint if exists stage2_reviewer_scores_total_score_check;
alter table public.stage2_reviewer_scores
  add constraint stage2_reviewer_scores_total_score_check
  check (total_score >= 0 and total_score <= 40) not valid;

alter table public.interview_sessions alter column total_questions set default 4;

drop trigger if exists trg_stage2_reviewer_scores_updated_at on public.stage2_reviewer_scores;
create trigger trg_stage2_reviewer_scores_updated_at
  before update on public.stage2_reviewer_scores
  for each row execute function public.set_updated_at();
