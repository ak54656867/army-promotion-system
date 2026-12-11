import { DEMO_USERS, getCurrentUser, isDemoModeEnabled } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase/server';
import { LoginClient } from '@/components/LoginClient';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const user = await getCurrentUser();
  const demoMode = isDemoModeEnabled();
  const supabaseReady = isSupabaseConfigured();

  return (
    <main className="min-h-screen bg-[#f4f5f2] px-4 py-8">
      <LoginClient
        demoMode={demoMode}
        supabaseReady={supabaseReady}
        demoUsers={demoMode ? DEMO_USERS : []}
        currentUserId={user?.id ?? null}
      />
    </main>
  );
}
