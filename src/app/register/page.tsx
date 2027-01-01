import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { AccountRequestForm } from '@/components/AccountRequestForm';

export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect('/login');
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return <main className="min-h-screen bg-[#f4f5f2] p-6"><div className="mx-auto max-w-xl rounded-lg border bg-white p-6">서버의 Supabase Service Role 환경변수가 설정되지 않았습니다. 관리자에게 문의하세요.</div></main>;
  }
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id, account_access_enabled')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) {
    return <main className="min-h-screen bg-[#f4f5f2] p-6"><div className="mx-auto max-w-xl rounded-lg border bg-white p-6">기존 계정 상태를 확인하지 못했습니다. 잠시 후 다시 시도하세요.</div></main>;
  }
  if (profile && profile.account_access_enabled !== false) redirect('/');

  const { data: existing, error: existingError } = await admin
    .from('account_requests')
    .select('status,rejection_reason')
    .eq('auth_user_id', user.id)
    .maybeSingle();
  if (existingError) {
    return <main className="min-h-screen bg-[#f4f5f2] p-6"><div className="mx-auto max-w-xl rounded-lg border bg-white p-6">기존 가입 신청 상태를 확인하지 못했습니다. 잠시 후 다시 시도하세요.</div></main>;
  }
  if (existing?.status === 'approved') redirect('/');
  const discordName = String(user.user_metadata?.global_name ?? user.user_metadata?.full_name ?? user.user_metadata?.user_name ?? 'Discord 사용자');

  return (
    <main className="min-h-screen bg-[#f4f5f2] px-4 py-10">
      <AccountRequestForm discordName={discordName} existingStatus={existing?.status ?? null} rejectionReason={existing?.rejection_reason ?? null} />
    </main>
  );
}
