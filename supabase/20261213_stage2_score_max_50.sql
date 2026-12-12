-- Restore the authoritative 50-point Stage 2 rubric:
-- Common questions 1-2: 10 points each (10/8/6/4)
-- Tailored questions 3-4: 15 points each (15/12/9/6)
-- Existing scores are preserved; all previous 40-point scores remain valid.
alter table public.promotion_applications
  drop constraint if exists promotion_applications_stage2_final_score_check;
alter table public.promotion_applications
  add constraint promotion_applications_stage2_final_score_check
  check (stage2_final_score >= 0 and stage2_final_score <= 50) not valid;

alter table public.interview_sessions
  drop constraint if exists interview_sessions_ai_draft_score_check;
alter table public.interview_sessions
  add constraint interview_sessions_ai_draft_score_check
  check (ai_draft_score >= 0 and ai_draft_score <= 50) not valid;

alter table public.stage2_reviewer_scores
  drop constraint if exists stage2_reviewer_scores_total_score_check;
alter table public.stage2_reviewer_scores
  add constraint stage2_reviewer_scores_total_score_check
  check (total_score >= 0 and total_score <= 50) not valid;
