-- Discord OAuth 최초 가입 및 계정 승인 워크플로
create table if not exists public.account_requests (
 id uuid primary key default gen_random_uuid(),
 auth_user_id uuid not null unique references auth.users(id) on delete cascade,
 discord_id text not null unique,
 discord_username text not null,
 display_name text not null,
 request_type text not null default 'promotion_applicant' check(request_type in ('personnel_staff','army_liaison','promotion_applicant')),
 roblox_nickname text not null,
 current_rank text not null,
 unit_name text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 reviewed_by uuid references public.profiles(id) on delete set null,
 reviewed_by_name text,
 reviewed_at timestamptz,
 rejection_reason text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.account_requests add column if not exists request_type text not null default 'promotion_applicant';
alter table public.account_requests drop constraint if exists account_requests_request_type_check;
alter table public.account_requests add constraint account_requests_request_type_check check(request_type in ('personnel_staff','army_liaison','promotion_applicant'));
create index if not exists idx_account_requests_status_created on public.account_requests(status,created_at desc);
alter table public.account_requests enable row level security;
revoke all on public.account_requests from anon,authenticated;
grant all on public.account_requests to service_role;
drop trigger if exists trg_account_requests_updated_at on public.account_requests;
create trigger trg_account_requests_updated_at before update on public.account_requests for each row execute function public.set_updated_at();
