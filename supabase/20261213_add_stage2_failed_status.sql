-- Add the missing status used when the AI stage-two score is below the pass threshold.
-- Existing applications and interview records are not modified.
ALTER TYPE public.promotion_status
  ADD VALUE IF NOT EXISTS 'STAGE2_FAILED';
