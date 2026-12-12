-- Add the applicant's forward service plan as a non-scored context field.
alter table public.promotion_applications
  add column if not exists future_service_plan text not null default '';
