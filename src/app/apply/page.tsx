import { AuthenticatedShell } from '@/components/AuthenticatedShell';
import { ApplicationFormClient } from '@/components/ApplicationFormClient';
import { getPromotionRepository } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export default async function ApplyPage() {
  return (
    <AuthenticatedShell>
      {async ({ user }) => {
        const repo = getPromotionRepository();
        const applications = await repo.listApplications(user);
        return <ApplicationFormClient applications={applications} />;
      }}
    </AuthenticatedShell>
  );
}
