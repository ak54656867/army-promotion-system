import Link from 'next/link';
import { AuthenticatedShell } from '@/components/AuthenticatedShell';
import { InterviewRoomClient } from '@/components/InterviewRoomClient';
import { canReviewStage1Or2 } from '@/lib/constants';
import { getPromotionRepository } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export default async function InterviewPage({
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
                면접 대상 심의 문서를 찾을 수 없습니다
              </h1>
              <Link
                href="/"
                className="mt-4 inline-block rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white"
              >
                상황판으로 이동
              </Link>
            </div>
          );
        }

        const isOwner =
          user.role === 'applicant' &&
          user.promotionAccessEnabled !== false &&
          application.discordId === user.discordId;
        const isBoard = canReviewStage1Or2(user.role);

        if (!isOwner && !isBoard) {
          return (
            <div className="rounded-lg border border-rose-200 bg-white p-8 text-center">
              <h1 className="text-lg font-bold text-[#17201c]">
                면접실 입장 권한이 없습니다
              </h1>
              <p className="mt-2 text-sm text-[#54625a]">
                본인에게 배정된 2차 웹 AI 구술 면접실만 입장할 수 있습니다.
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

        const session = await repo.getInterviewSessionByApplicationId(application.id);
        return (
          <InterviewRoomClient
            application={application}
            initialSession={session}
            canStartInterview={isOwner}
          />
        );
      }}
    </AuthenticatedShell>
  );
}
