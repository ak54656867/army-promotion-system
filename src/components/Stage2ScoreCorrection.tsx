'use client';

import { useState } from 'react';
import type { InterviewSession, PromotionApplication } from '@/types/domain';

export function Stage2ScoreCorrection({ application, interview }: { application: PromotionApplication; interview: InterviewSession | null }) {
  const original = interview?.aiDraftBreakdown?.questionScores ?? [];
  const [scores, setScores] = useState(() => original.map((item) => ({ index: item.index, score: item.score, rationale: item.rationale })));
  const [comment, setComment] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const total = scores.reduce((sum, item) => sum + (Number(item.score) || 0), 0);
  if (!original.length) return null;

  async function save() {
    if (comment.trim().length < 5) { setFeedback('정정 사유를 5자 이상 입력하세요.'); return; }
    setBusy(true); setFeedback('');
    try {
      const response = await fetch('/api/applications/' + application.id + '/stage2-correction', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionScores: scores, comment: comment.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '2차 점수 정정에 실패했습니다.');
      const warnings = [
        data.accountAccessRestorePending ? '신청자 계정 접근 권한 복구가 완료되지 않았습니다.' : '',
        data.accountAccessAuditLogPending ? '계정 접근 복구 감사 로그 저장에 실패했습니다.' : '',
        data.auditLogPending ? '감사 로그 저장에 실패했습니다.' : '',
      ].filter(Boolean);
      if (warnings.length) {
        setFeedback('점수 정정은 저장되었습니다: ' + data.score + '/50점 · ' + data.status + ' / ' + warnings.join(' '));
        return;
      }
      window.location.reload();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : '정정 처리 중 오류가 발생했습니다.');
    } finally { setBusy(false); }
  }

  return (
    <section className="space-y-4 rounded-lg border border-[#c8d5ca] bg-white p-5 xl:col-span-12">
      <div className="border-b border-[#ebeee9] pb-3">
        <h2 className="text-base font-bold text-[#17201c]">2차 AI 평가 점수 정정</h2>
        <p className="mt-1 text-xs text-[#54625a]">기존 AI 문항별 점수·근거를 기준으로 정정합니다. 원본 면접 답변과 이전 평가 기록은 보존되며, 정정 내역은 감사 로그에 남습니다.</p>
        <p className="mt-2 text-sm font-semibold">현재 저장 점수 {application.stage2FinalScore ?? interview?.aiDraftScore ?? 0}/50점 · 정정 입력 합계 {total.toFixed(1)}/50점</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {scores.map((item, index) => {
          const source = original[index];
          const max = Number(source.maxScore || 0);
          return <div key={item.index} className="rounded border border-[#e3e7e0] p-3">
            <p className="text-sm font-semibold">문항 {item.index + 1} · 최대 {max}점</p>
            <label className="mt-2 block text-xs">점수</label>
            <input type="number" min="0" max={max} step="1" value={item.score}
              onChange={(e) => setScores((prev) => prev.map((row, i) => i === index ? { ...row, score: Number(e.target.value) } : row))}
              className="mt-1 w-full rounded border border-[#cfd7ce] px-3 py-2 text-sm" />
            <label className="mt-2 block text-xs">평가 근거</label>
            <textarea rows={3} maxLength={2000} value={item.rationale}
              onChange={(e) => setScores((prev) => prev.map((row, i) => i === index ? { ...row, rationale: e.target.value } : row))}
              className="mt-1 w-full rounded border border-[#cfd7ce] px-3 py-2 text-xs" />
          </div>;
        })}
      </div>
      <div>
        <label className="text-xs font-semibold">정정 사유 *</label>
        <textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] px-3 py-2 text-sm" placeholder="점수 정정 근거를 5자 이상 입력하세요." />
      </div>
      {feedback && <p className="text-xs text-rose-700">{feedback}</p>}
      <button type="button" disabled={busy || total > 50 || scores.some((item, i) => !Number.isInteger(item.score) || item.score < 0 || item.score > Number(original[i].maxScore || 0) || item.rationale.trim().length < 5)}
        onClick={save} className="rounded bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
        {busy ? '저장 중…' : '2차 점수 정정 저장'}
      </button>
    </section>
  );
}
