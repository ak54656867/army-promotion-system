import { AuthenticatedShell } from '@/components/AuthenticatedShell';
import { AccountRequestsManager } from '@/components/AccountRequestsManager';
import { canManageWhitelist } from '@/lib/constants';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export default async function AccountRequestsPage() {
  return <AuthenticatedShell>{async ({ user }) => {
    if (!['department_head', 'personnel_review_chief'].includes(user.role)) return <div className="rounded-lg border bg-white p-8 text-center"><h1 className="font-bold">접근 권한이 없습니다.</h1></div>;
    const admin = createSupabaseAdminClient();
    if (!admin) return <div className="rounded-lg border bg-white p-6">Supabase Service Role 환경변수가 필요합니다.</div>;
    const { data } = await admin.from('account_requests').select('*').order('created_at', { ascending: false }).limit(200);
    const rows = data ?? [];
    const userIds = rows.map((row: { auth_user_id: string }) => row.auth_user_id).filter(Boolean);
    const { data: profiles } = userIds.length ? await admin.from('profiles').select('id, role').in('id', userIds) : { data: [] };
    const roleByUserId = new Map((profiles ?? []).map((profile: { id: string; role: string }) => [profile.id, profile.role]));
    const requests = rows.map((row: { auth_user_id: string }) => ({ ...row, role: roleByUserId.get(row.auth_user_id) ?? 'applicant' }));
    return <AccountRequestsManager initialRequests={requests} canAssignRoles={user.role === 'department_head'} canManageRanks={user.role === 'department_head' || user.role === 'personnel_review_chief'} canManagePermissions={user.role === 'department_head'} />;
  }}</AuthenticatedShell>;
}
