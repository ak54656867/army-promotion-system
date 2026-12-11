import { redirect } from 'next/navigation';
import { DEMO_USERS, getCurrentUser, isDemoModeEnabled } from '@/lib/auth';
import { getPromotionRepository } from '@/lib/repository';
import { AppShell } from '@/components/AppShell';
import type { UserProfile } from '@/types/domain';

interface AuthenticatedShellProps {
  children: (ctx: {
    user: UserProfile;
    demoMode: boolean;
    repositoryMode: 'supabase' | 'demo';
  }) => Promise<React.ReactNode> | React.ReactNode;
}

export async function AuthenticatedShell({ children }: AuthenticatedShellProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const demoMode = isDemoModeEnabled();
  const repo = getPromotionRepository();
  const content = await children({ user, demoMode, repositoryMode: repo.mode });

  return (
    <AppShell
      user={user}
      demoMode={demoMode}
      repositoryMode={repo.mode}
      demoUsers={demoMode ? DEMO_USERS : []}
    >
      {content}
    </AppShell>
  );
}
