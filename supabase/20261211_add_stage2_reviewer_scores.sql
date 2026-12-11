-- Independent Stage 2 scoring by each reviewer. Run once in Supabase SQL Editor.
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
drop trigger if exists trg_stage2_reviewer_scores_updated_at on public.stage2_reviewer_scores;
create trigger trg_stage2_reviewer_scores_updated_at before update on public.stage2_reviewer_scores for each row execute function public.set_updated_at();
