'use client';

import Link from 'next/link';
import type { PromotionApplication } from '@/types/domain';
import { StatusBadge } from '@/components/StatusBadge';

export function LiaisonScoreView({ application, stage2AiScore }: { application: PromotionApplication; stage2AiScore: number | null }) {
  const stage1Available = Boolean(application.stage1AiDraft || application.stage1EvaluatedAt || application.stage1Total > 0);
  const visibleStage2Score = application.stage2FinalScore ?? stage2AiScore;
  const stage2Available = visibleStage2Score !== null || application.status === 'STAGE2_FAILED' || application.status === 'FINAL_APPROVAL_PENDING' || application.status === 'APPROVED' || application.status === 'REJECTED';

  return (
    <main className="mx-auto max-w-3xl space-y-6">
      <header className="border-b border-[#dce1da] pb-5">
        <p className="font-mono text-xs font-semibold text-[#5c6a62]">{application.documentNumber}</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#17201c]">진급 신청 평가 점수</h1>
        <p className="mt-2 text-sm text-[#4a5750]">
          {application.robloxNickname} · {application.unitName} · {application.currentRank} → {application.targetRank}
        </p>
        <div className="mt-3"><StatusBadge status={application.status} /></div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <article className="rounded-lg border border-[#dce1da] bg-white p-5">
          <p className="text-sm font-semibold text-[#5c6a62]">1차 서류 평가</p>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-[#1c3127]">
            {stage1Available ? application.stage1Total.toFixed(1) : '평가 대기'}
            {stage1Available && <span className="ml-1 text-base font-medium text-[#6c7a72]">/ 50점</span>}
          </p>
        </article>
        <article className="rounded-lg border border-[#dce1da] bg-white p-5">
          <p className="text-sm font-semibold text-[#5c6a62]">2차 구술 평가</p>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-[#1c3127]">
            {visibleStage2Score !== null
              ? visibleStage2Score.toFixed(1)
              : stage2Available ? '평가 결과 확인 중' : '면접 전'}
            {visibleStage2Score !== null && <span className="ml-1 text-base font-medium text-[#6c7a72]">/ 50점</span>}
          </p>
        </article>
      </section>

      <p className="rounded-lg border border-[#e3e7e1] bg-[#f8faf7] p-4 text-xs leading-6 text-[#536158]">
        본 화면은 본인이 등록한 진급 신청 건의 단계별 총점만 제공합니다. 문항별 점수, 평가 근거, AI 분석 내용, 면접 답변 및 심의 의견은 열람할 수 없습니다. 평가 결과가 아직 확정되지 않은 단계는 점수가 표시되지 않습니다.
      </p>

      <Link href="/whitelist" className="inline-flex rounded-md border border-[#cfd7ce] bg-white px-4 py-2.5 text-sm font-semibold text-[#1c3127] hover:bg-[#eef2ed]">
        화이트리스트 목록으로
      </Link>
    </main>
  );
}
