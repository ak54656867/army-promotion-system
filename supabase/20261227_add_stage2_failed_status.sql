-- Add the explicit second-stage failure state for existing Supabase projects.
-- Safe to run repeatedly; existing application and interview records are preserved.
alter type public.promotion_status
  add value if not exists 'STAGE2_FAILED' after 'STAGE2_REVIEW_PENDING';
