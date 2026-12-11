import { AuthenticatedShell } from '@/components/AuthenticatedShell';
import { DashboardClient } from '@/components/DashboardClient';
import { getPromotionRepository } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  return (
    <AuthenticatedShell>
      {async ({ user }) => {
        const repo = getPromotionRepository();
        const applications = await repo.listApplications(user);
        return <DashboardClient user={user} applications={applications} />;
      }}
    </AuthenticatedShell>
  );
}
