-- 진급 심사 탈락 계정의 전체 시스템 권한 회수 및 재가입 신청 지원
alter table public.profiles
  add column if not exists account_access_enabled boolean not null default true;

update public.profiles
set account_access_enabled = true
where account_access_enabled is null;
