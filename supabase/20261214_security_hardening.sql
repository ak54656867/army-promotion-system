-- 2026-12-14 security hardening: enforce account and promotion access in RLS.
-- This migration changes access policies only; it does not delete or rewrite user data.

create or replace function public.current_user_account_access_enabled()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.account_access_enabled from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

create or replace function public.current_user_promotion_access_enabled()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select p.account_access_enabled and p.promotion_access_enabled
      from public.profiles p
      where p.id = auth.uid()
    ),
    false
  );
$$;

revoke all on function public.current_user_account_access_enabled() from public, anon;
revoke all on function public.current_user_promotion_access_enabled() from public, anon;
grant execute on function public.current_user_account_access_enabled() to authenticated, service_role;
grant execute on function public.current_user_promotion_access_enabled() to authenticated, service_role;

-- Profiles: even self-read is disabled after full account access revocation.
drop policy if exists "profiles_self_or_staff_select" on public.profiles;
create policy "profiles_self_or_staff_select"
  on public.profiles for select
  using (
    public.current_user_account_access_enabled()
    and (
      id = auth.uid()
      or public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
      or (
        public.current_user_role() in ('commander', 'chief_of_staff')
        and unit_name = public.current_user_unit()
      )
    )
  );

-- Whitelist: applicants must retain both account access and promotion access.
drop policy if exists "whitelist_role_scoped_select" on public.promotion_whitelists;
create policy "whitelist_role_scoped_select"
  on public.promotion_whitelists for select
  using (
    public.current_user_account_access_enabled()
    and (
      public.current_user_role() in ('liaison', 'reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
      or (
        public.current_user_role() in ('commander', 'chief_of_staff')
        and unit_name = public.current_user_unit()
      )
      or (
        public.current_user_role() = 'applicant'
        and public.current_user_promotion_access_enabled()
        and (
          applicant_profile_id = auth.uid()
          or discord_id = public.current_user_discord_id()
        )
      )
    )
  );

-- Applications: prevent direct Supabase REST reads after either access flag is revoked.
drop policy if exists "applications_role_scoped_select" on public.promotion_applications;
create policy "applications_role_scoped_select"
  on public.promotion_applications for select
  using (
    public.current_user_account_access_enabled()
    and (
      public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
      or (
        public.current_user_role() in ('commander', 'chief_of_staff')
        and unit_name = public.current_user_unit()
      )
      or (
        public.current_user_role() = 'applicant'
        and public.current_user_promotion_access_enabled()
        and (
          applicant_profile_id = auth.uid()
          or discord_id = public.current_user_discord_id()
        )
      )
    )
  );

-- Interview sessions: applicant reads require active account and promotion access.
drop policy if exists "interview_sessions_select" on public.interview_sessions;
create policy "interview_sessions_select"
  on public.interview_sessions for select
  using (
    public.current_user_account_access_enabled()
    and (
      public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
      or (
        public.current_user_role() = 'applicant'
        and public.current_user_promotion_access_enabled()
        and exists (
          select 1
          from public.promotion_applications a
          where a.id = interview_sessions.application_id
            and (
              a.applicant_profile_id = auth.uid()
              or a.discord_id = public.current_user_discord_id()
            )
        )
      )
    )
  );

-- Interview transcripts use the same applicant access boundary as their sessions.
drop policy if exists "interview_messages_select" on public.interview_messages;
create policy "interview_messages_select"
  on public.interview_messages for select
  using (
    public.current_user_account_access_enabled()
    and (
      public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
      or (
        public.current_user_role() = 'applicant'
        and public.current_user_promotion_access_enabled()
        and exists (
          select 1
          from public.interview_sessions s
          join public.promotion_applications a on a.id = s.application_id
          where s.id = interview_messages.session_id
            and (
              a.applicant_profile_id = auth.uid()
              or a.discord_id = public.current_user_discord_id()
            )
        )
      )
    )
  );

-- Audit logs remain readable only by active authorized personnel.
drop policy if exists "audit_logs_read_authorized" on public.audit_logs;
create policy "audit_logs_read_authorized"
  on public.audit_logs for select
  using (
    public.current_user_account_access_enabled()
    and public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
  );
