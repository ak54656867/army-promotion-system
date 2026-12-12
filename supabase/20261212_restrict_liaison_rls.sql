-- Restrict direct authenticated reads for the liaison role.
-- Liaisons manage the promotion whitelist, but must not read all applications,
-- staff profiles, or audit logs through the Supabase REST API.
drop policy if exists "profiles_self_or_staff_select" on public.profiles;
create policy "profiles_self_or_staff_select"
  on public.profiles for select
  using (
    id = auth.uid()
    or public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
    or (
      public.current_user_role() in ('commander', 'chief_of_staff')
      and unit_name = public.current_user_unit()
    )
  );

drop policy if exists "applications_role_scoped_select" on public.promotion_applications;
create policy "applications_role_scoped_select"
  on public.promotion_applications for select
  using (
    public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head')
    or (
      public.current_user_role() in ('commander', 'chief_of_staff')
      and unit_name = public.current_user_unit()
    )
    or (
      public.current_user_role() = 'applicant'
      and (
        applicant_profile_id = auth.uid()
        or discord_id = public.current_user_discord_id()
      )
    )
  );

drop policy if exists "audit_logs_read_authorized" on public.audit_logs;
create policy "audit_logs_read_authorized"
  on public.audit_logs for select
  using (public.current_user_role() in ('reviewer', 'director', 'personnel_review_officer', 'personnel_review_chief', 'department_head'));
