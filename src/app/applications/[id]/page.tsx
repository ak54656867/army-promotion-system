import Link from 'next/link';
import { AuthenticatedShell } from '@/components/AuthenticatedShell';
import { ApplicationDetailClient } from '@/components/ApplicationDetailClient';
import { LiaisonScoreView } from '@/components/LiaisonScoreView';
import { canReviewStage1Or2 } from '@/lib/constants';
import { getPromotionRepository } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <AuthenticatedShell>
      {async ({ user }) => {
        const repo = getPromotionRepository();
        const application = await repo.getApplicationById(id);

        if (!application) {
          return (
            <div className="rounded-lg border border-[#dce1da] bg-white p-8 text-center">
              <h1 className="text-lg font-bold text-[#17201c]">
                심의 문서를 찾을 수 없습니다
              </h1>
              <Link
                href="/"
                className="mt-4 inline-block rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white"
              >
                목록으로 이동
              </Link>
            </div>
          );
        }

        const isBoard = canReviewStage1Or2(user.role);
        const isUnitCommander =
          (user.role === 'commander' || user.role === 'chief_of_staff') &&
          application.unitName === user.unitName;
        const isOwner =
          user.role === 'applicant' && application.discordId === user.discordId;
        const liaisonWhitelists = user.role === 'liaison' ? await repo.listWhitelists(user) : [];
        const isLiaisonOwner = user.role === 'liaison' && liaisonWhitelists.some(
          (whitelist) => whitelist.id === application.whitelistId && whitelist.registeredBy === user.id
        );

        if (!isBoard && !isUnitCommander && !isOwner && !isLiaisonOwner) {
          return (
            <div className="rounded-lg border border-rose-200 bg-white p-8 text-center">
              <h1 className="text-lg font-bold text-[#17201c]">열람 권한이 없습니다</h1>
              <p className="mt-2 text-sm text-[#54625a]">
                본인 신청 건 또는 소속 부대({user.unitName}) 대상자 문서만 열람할 수 있습니다.
              </p>
              <Link
                href="/"
                className="mt-4 inline-block rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white"
              >
                상황판으로 이동
              </Link>
            </div>
          );
        }

        if (isLiaisonOwner) {
          const liaisonInterview = await repo.getInterviewSessionByApplicationId(application.id);
          const stage2AiScore = liaisonInterview?.aiDraftBreakdown?.evaluationStatus === 'COMPLETED'
            ? liaisonInterview.aiDraftScore
            : null;
          return (
            <LiaisonScoreView
              summary={{
                documentNumber: application.documentNumber,
                robloxNickname: application.robloxNickname,
                unitName: application.unitName,
                currentRank: application.currentRank,
                targetRank: application.targetRank,
                status: application.status,
                stage1Score: application.stage1AiDraft || application.stage1EvaluatedAt || application.stage1Total > 0
                  ? application.stage1Total
                  : null,
                stage2Score: application.stage2FinalScore ?? stage2AiScore,
              }}
            />
          );
        }

        const interview =
          canReviewStage1Or2(user.role) || isOwner
            ? await repo.getInterviewSessionByApplicationId(application.id)
            : null;

        return (
          <ApplicationDetailClient
            key={application.id}
            user={user}
            initialApplication={application}
            initialInterview={interview}
          />
        );
      }}
    </AuthenticatedShell>
  );
}
