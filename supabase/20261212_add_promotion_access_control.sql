-- 2차 면접 40점 통과 및 진급신청자 권한 회수
alter table public.profiles
  add column if not exists promotion_access_enabled boolean not null default true;

-- 기존 계정은 현재 권한을 유지하고, 2차 통과 시에만 false로 전환한다.
update public.profiles
set promotion_access_enabled = true
where promotion_access_enabled is null;
