'use client';

import Link from 'next/link';
import type { PromotionStatus } from '@/types/domain';
import { StatusBadge } from '@/components/StatusBadge';

interface LiaisonScoreSummary {
  documentNumber: string;
  robloxNickname: string;
  unitName: string;
  currentRank: string;
  targetRank: string;
  status: PromotionStatus;
  stage1Score: number | null;
  stage2Score: number | null;
}

export function LiaisonScoreView({ summary }: { summary: LiaisonScoreSummary }) {
  return (
    <main className="mx-auto max-w-3xl space-y-6">
      <header className="border-b border-[#dce1da] pb-5">
        <p className="font-mono text-xs font-semibold text-[#5c6a62]">{summary.documentNumber}</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#17201c]">진급 신청 평가 점수</h1>
        <p className="mt-2 text-sm text-[#4a5750]">
          {summary.robloxNickname} · {summary.unitName} · {summary.currentRank} → {summary.targetRank}
        </p>
        <div className="mt-3"><StatusBadge status={summary.status} /></div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <article className="rounded-lg border border-[#dce1da] bg-white p-5">
          <p className="text-sm font-semibold text-[#5c6a62]">1차 서류 평가</p>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-[#1c3127]">
            {summary.stage1Score !== null ? summary.stage1Score.toFixed(1) : '평가 대기'}
            {summary.stage1Score !== null && <span className="ml-1 text-base font-medium text-[#6c7a72]">/ 50점</span>}
          </p>
        </article>
        <article className="rounded-lg border border-[#dce1da] bg-white p-5">
          <p className="text-sm font-semibold text-[#5c6a62]">2차 구술 평가</p>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-[#1c3127]">
            {summary.stage2Score !== null ? summary.stage2Score.toFixed(1) : '면접 전 또는 평가 대기'}
            {summary.stage2Score !== null && <span className="ml-1 text-base font-medium text-[#6c7a72]">/ 50점</span>}
          </p>
        </article>
      </section>

      <p className="rounded-lg border border-[#e3e7e1] bg-[#f8faf7] p-4 text-xs leading-6 text-[#536158]">
        본 화면은 본인이 등록한 진급 신청 건의 단계별 총점만 제공합니다. 문항별 점수, 평가 근거, AI 분석 내용, 면접 답변 및 심의 의견은 공개하지 않습니다. 점수가 아직 산출되지 않은 단계는 평가 대기로 표시됩니다.
      </p>

      <Link href="/whitelist" className="inline-flex rounded-md border border-[#cfd7ce] bg-white px-4 py-2.5 text-sm font-semibold text-[#1c3127] hover:bg-[#eef2ed]">
        화이트리스트 목록으로
      </Link>
    </main>
  );
}
