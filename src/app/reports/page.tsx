import Link from 'next/link';
import { AuthenticatedShell } from '@/components/AuthenticatedShell';
import { ReportsCenterClient } from '@/components/ReportsCenterClient';
import { canMakeFinalDecision, canReviewStage1Or2 } from '@/lib/constants';
import { getPromotionRepository } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export default async function ReportsPage() {
  return (
    <AuthenticatedShell>
      {async ({ user }) => {
        if (!canReviewStage1Or2(user.role)) {
          return (
            <div className="rounded-lg border border-rose-200 bg-white p-8 text-center">
              <h1 className="text-lg font-bold text-[#17201c]">접근 권한이 없습니다</h1>
              <p className="mt-2 text-sm text-[#54625a]">
                최종 인가 및 육본 인사보고 출력 센터는 심의관·처장·부장만 열람할 수 있습니다.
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
        const allApps = await repo.listApplications(user);
        const reportable = allApps.filter((a) =>
          [
            'STAGE1_SUBMITTED',
            'STAGE1_REVIEWING',
            'STAGE1_FAILED',
            'STAGE2_FAILED',
            'STAGE2_INTERVIEW_PENDING',
            'STAGE2_INTERVIEW_IN_PROGRESS',
            'STAGE2_REVIEW_PENDING',
            'FINAL_APPROVAL_PENDING',
            'APPROVED',
            'REJECTED',
          ].includes(a.status)
        );

        const rows = await Promise.all(
          reportable.map(async (application) => ({
            application,
            interview: await repo.getInterviewSessionByApplicationId(application.id),
          }))
        );

        return <ReportsCenterClient rows={rows} canEditScores={canMakeFinalDecision(user.role)} />;
      }}
    </AuthenticatedShell>
  );
}
