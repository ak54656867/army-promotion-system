-- The application performs sensitive mutations through authenticated API routes
-- using the server-only Supabase service role key. The browser anon/authenticated
-- clients must not be able to write entire rows directly.
--
-- Apply after confirming SUPABASE_SERVICE_ROLE_KEY is configured in Vercel.
-- Service-role requests bypass RLS; normal authenticated browser requests do not.

-- Profiles contain trusted identity, Discord ID, rank, unit and role fields.
drop policy if exists "profiles_self_update" on public.profiles;

-- Whitelist changes are performed through /api/whitelist after role checks.
drop policy if exists "whitelist_liaison_insert" on public.promotion_whitelists;
drop policy if exists "whitelist_liaison_update" on public.promotion_whitelists;

-- Application rows contain trusted identity, commander scores, reviewer scores,
-- workflow status and final decisions. Do not permit broad client-side row updates.
drop policy if exists "applications_applicant_update" on public.promotion_applications;
drop policy if exists "applications_commander_unit_update" on public.promotion_applications;
drop policy if exists "applications_board_update" on public.promotion_applications;

-- Interview state, transcript and integrity counters are server-managed.
drop policy if exists "interview_sessions_applicant_or_board_write" on public.interview_sessions;
drop policy if exists "interview_messages_insert" on public.interview_messages;

-- Audit entries must only be written by trusted server-side operations.
drop policy if exists "audit_logs_insert_authenticated" on public.audit_logs;
