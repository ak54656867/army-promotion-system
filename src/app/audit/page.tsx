import Link from 'next/link';
import { AuthenticatedShell } from '@/components/AuthenticatedShell';
import { AuditLogTable } from '@/components/AuditLogTable';
import { canViewAuditLogs } from '@/lib/constants';
import { getPromotionRepository } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export default async function AuditPage() {
  return (
    <AuthenticatedShell>
      {async ({ user }) => {
        if (!canViewAuditLogs(user.role)) {
          return (
            <div className="rounded-lg border border-rose-200 bg-white p-8 text-center">
              <h1 className="text-lg font-bold text-[#17201c]">접근 권한이 없습니다</h1>
              <p className="mt-2 text-sm text-[#54625a]">
                감사 로그는 인사심의담당관·인사심의처장·육군인사참모부장만 열람할 수 있습니다.
              </p>
              <Link
                href="/"
                className="mt-4 inline-block rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white"
              >
                상황판으로 돌아가기
              </Link>
            </div>
          );
        }

        const repo = getPromotionRepository();
        const logs = await repo.listAuditLogs(150);
        return <AuditLogTable logs={logs} />;
      }}
    </AuthenticatedShell>
  );
}
