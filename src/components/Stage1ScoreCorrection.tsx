'use client';

import { useMemo, useState } from 'react';
import type { PromotionApplication } from '@/types/domain';

export function Stage1ScoreCorrection({ application }: { application: PromotionApplication }) {
  const [disciplineNotes, setDisciplineNotes] = useState(application.disciplineRecordNotes ?? '');
  const [discipline, setDiscipline] = useState(String(application.scoreDiscipline ?? application.stage1AiDraft?.suggestedScores.discipline ?? 0));
  const [reasonScore, setReasonScore] = useState(String(application.scoreReason ?? application.stage1AiDraft?.suggestedScores.reason ?? 0));
  const [dutyHistory, setDutyHistory] = useState(String(application.scoreDutyHistory ?? application.stage1AiDraft?.suggestedScores.dutyHistory ?? 0));
  const [achievements, setAchievements] = useState(String(application.scoreAchievements ?? application.stage1AiDraft?.suggestedScores.achievements ?? 0));
  const [commanderOpinion, setCommanderOpinion] = useState(String(application.commanderOpinionScore ?? application.stage1AiDraft?.suggestedScores.commanderOpinion ?? 0));
  const [correctionReason, setCorrectionReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const total = useMemo(
    () => [discipline, reasonScore, dutyHistory, achievements, commanderOpinion]
      .reduce((sum, value) => sum + (Number(value) || 0), 0),
    [discipline, reasonScore, dutyHistory, achievements, commanderOpinion],
  );

  async function saveCorrection() {
    if (correctionReason.trim().length < 5) {
      setFeedback('점수 정정 사유를 5자 이상 입력하세요.');
      return;
    }
    const values = [discipline, reasonScore, dutyHistory, achievements, commanderOpinion];
    if (values.some((value) => value.trim() === '' || !Number.isFinite(Number(value)))) {
      setFeedback('모든 항목에 올바른 점수를 입력하세요.');
      return;
    }
    const unlocksStage2 = application.status === 'STAGE1_FAILED' && total >= 35;
    const confirmMessage = unlocksStage2
      ? '정정 점수가 35점 이상입니다. 저장하면 1차 미통과 상태가 해제되고 2차 면접 대기로 전환됩니다. 계속할까요?'
      : '1차 AI 평가 점수를 정정할까요? 최종 인가 전 심의 단계는 유지되며 변경 내역은 감사기록에 남습니다.';
    if (!window.confirm(confirmMessage)) return;

    setBusy(true);
    setFeedback('');
    try {
      const response = await fetch(`/api/applications/${application.id}/stage1-score/correction`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          disciplineRecordNotes: disciplineNotes,
          scoreDiscipline: Number(discipline),
          scoreReason: Number(reasonScore),
          scoreDutyHistory: Number(dutyHistory),
          scoreAchievements: Number(achievements),
          scoreCommanderOpinion: Number(commanderOpinion),
          reason: correctionReason,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? '점수 정정에 실패했습니다.');
      window.location.reload();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : '점수 정정 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-lg border-2 border-amber-300 bg-amber-50/60 p-5 xl:col-span-12">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#17201c]">1차 AI 평가 점수 정정</h2>
          <p className="mt-1 text-xs leading-5 text-[#54625a]">
            인사심의담당관·처장·부장 권한입니다. AI 평가의 변경 전 내용과 정정 점수·사유를 감사기록에 남깁니다. 1차 미통과 건을 35점 이상으로 정정하면 2차 면접 대기로 전환됩니다.
          </p>
        </div>
        <span className="rounded bg-white px-3 py-1.5 text-sm font-bold text-[#1c3127]">정정 예정 합계 {total.toFixed(1)} / 50점</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs font-semibold text-[#314038]">징계 사항 (0~5점)
          <input type="number" min="0" max="5" step="0.5" value={discipline} onChange={(e) => setDiscipline(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm" />
        </label>
        <label className="text-xs font-semibold text-[#314038]">진급 신청 사유 (0~10점)
          <input type="number" min="0" max="10" step="0.5" value={reasonScore} onChange={(e) => setReasonScore(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm" />
        </label>
        <label className="text-xs font-semibold text-[#314038]">직무 수행 이력 (0~10점)
          <input type="number" min="0" max="10" step="0.5" value={dutyHistory} onChange={(e) => setDutyHistory(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm" />
        </label>
        <label className="text-xs font-semibold text-[#314038]">전입 후 업무 성과 (0~15점)
          <input type="number" min="0" max="15" step="0.5" value={achievements} onChange={(e) => setAchievements(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm" />
        </label>
        <label className="text-xs font-semibold text-[#314038]">지휘관 종합 의견 (0~10점)
          <input type="number" min="0" max="10" step="0.5" value={commanderOpinion} onChange={(e) => setCommanderOpinion(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm" />
        </label>
      </div>
      <label className="block text-xs font-semibold text-[#314038]">징계 기록 확인 메모
        <input value={disciplineNotes} onChange={(e) => setDisciplineNotes(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 text-sm" placeholder="공식 조회 결과 또는 확인 메모" />
      </label>
      <label className="block text-xs font-semibold text-[#314038]">정정 사유 *
        <textarea rows={3} value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 text-sm" placeholder="정정 근거를 5자 이상 입력하세요." />
      </label>
      {feedback && <p className="text-xs font-semibold text-rose-700">{feedback}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#54625a]">현재 심의 상태: <strong>{application.status}</strong>{application.status === 'STAGE1_FAILED' && total >= 35 ? ' · 저장 시 2차 면접 대기로 전환' : ''}</p>
        <button type="button" disabled={busy} onClick={saveCorrection} className="rounded bg-[#1c3127] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">
          {busy ? '저장 중…' : '점수 정정 저장'}
        </button>
      </div>
    </section>
  );
}
