-- 1차 진급 신청서 작성 무결성 기록
alter table public.promotion_applications
  add column if not exists application_duration_seconds integer not null default 0,
  add column if not exists application_submit_attempts integer not null default 0,
  add column if not exists application_paste_block_count integer not null default 0,
  add column if not exists application_tab_switch_count integer not null default 0,
  add column if not exists application_integrity_events jsonb not null default '[]'::jsonb;

alter table public.promotion_applications
  add constraint promotion_applications_application_duration_nonnegative
    check (application_duration_seconds >= 0),
  add constraint promotion_applications_application_attempts_nonnegative
    check (application_submit_attempts >= 0),
  add constraint promotion_applications_application_paste_nonnegative
    check (application_paste_block_count >= 0),
  add constraint promotion_applications_application_tab_nonnegative
    check (application_tab_switch_count >= 0);
