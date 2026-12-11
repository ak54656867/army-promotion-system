-- Add the current application role names to the existing enum.
-- Run this migration by itself before deploying code that assigns these roles.
alter type public.user_role add value if not exists 'personnel_review_officer';
alter type public.user_role add value if not exists 'personnel_review_chief';
