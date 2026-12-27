import Link from 'next/link';
import { AuthenticatedShell } from '@/components/AuthenticatedShell';
import { ReportsCenterClient } from '@/components/ReportsCenterClient';
import { canMakeFinalDecision } from '@/lib/constants';
import { getPromotionRepository } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export default async function ReportsPage() {
  return (
    <AuthenticatedShell>
      {async ({ user }) => {
        if (!canMakeFinalDecision(user.role)) {
          return (
            <div className="rounded-lg border border-rose-200 bg-white p-8 text-center">
              <h1 className="text-lg font-bold text-[#17201c]">접근 권한이 없습니다</h1>
              <p className="mt-2 text-sm text-[#54625a]">
                최종 인가 및 육본 인사보고 센터는 인사심의처장·인사참모부장만 열람할 수 있습니다.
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
            'STAGE1_REVIEWING',
            'STAGE1_SUBMITTED',
            'STAGE1_FAILED',
            'STAGE2_INTERVIEW_PENDING',
            'STAGE2_INTERVIEW_IN_PROGRESS',
            'STAGE2_REVIEW_PENDING',
            'STAGE2_FAILED',
            'FINAL_APPROVAL_PENDING',
            'APPROVED',
            'REJECTED',
          ].includes(a.status)
        );

        const normalizedReportable = reportable.map((application) => {
          const draft = application.stage1AiDraft;
          if (!draft || application.disciplineRecordNotes?.trim()) return application;
          const previousDiscipline = Number(draft.suggestedScores.discipline ?? 0);
          if (previousDiscipline === 5) return application;
          const suggestedScores = { ...draft.suggestedScores, discipline: 5 };
          const suggestedTotal = Number((draft.suggestedTotal + 5 - previousDiscipline).toFixed(1));
          const normalizedDraft = {
            ...draft,
            suggestedScores,
            suggestedTotal,
            disciplineReviewHold: false,
            rationale: {
              ...draft.rationale,
              discipline: '징계 사항이 기재되지 않아 별도 감점 없이 5점 만점을 부여했습니다. 미기재 자체를 징계 사실로 보지 않습니다.',
            },
            reviewFlags: (draft.reviewFlags ?? []).filter((flag) => !flag.includes('징계 기록 미입력')),
          };
          return { ...application, stage1AiDraft: normalizedDraft, stage1Total: suggestedTotal, scoreDiscipline: 5 };
        });

        const rows = await Promise.all(
          normalizedReportable.map(async (application) => ({
            application,
            interview: await repo.getInterviewSessionByApplicationId(application.id),
          }))
        );

        return <ReportsCenterClient rows={rows} />;
      }}
    </AuthenticatedShell>
  );
}
