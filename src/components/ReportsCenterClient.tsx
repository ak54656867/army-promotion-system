'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Copy, Download, FileSpreadsheet, Printer } from 'lucide-react';
import type { InterviewSession, PromotionApplication } from '@/types/domain';
import { generatePersonnelReportText } from '@/lib/report/personnel-report';
import { StatusBadge } from '@/components/StatusBadge';
import { Stage1ScoreCorrection } from '@/components/Stage1ScoreCorrection';
import { Stage2ScoreCorrection } from '@/components/Stage2ScoreCorrection';
import { STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF, TOTAL_PASS_CUTOFF } from '@/lib/constants';

interface ReportRow {
  application: PromotionApplication;
  interview: InterviewSession | null;
}

export function ReportsCenterClient({ rows }: { rows: ReportRow[] }) {
  const [selectedId, setSelectedId] = useState<string>(rows[0]?.application.id ?? '');
  const [copied, setCopied] = useState(false);

  const selected = rows.find((r) => r.application.id === selectedId) ?? rows[0] ?? null;
  const selectedDraft = selected?.application.stage1AiDraft ?? null;
  const scores = selected ? [
    String(selectedDraft?.suggestedScores.discipline ?? selected.application.scoreDiscipline ?? ''),
    String(selectedDraft?.suggestedScores.reason ?? selected.application.scoreReason ?? ''),
    String(selectedDraft?.suggestedScores.dutyHistory ?? selected.application.scoreDutyHistory ?? ''),
    String(selectedDraft?.suggestedScores.achievements ?? selected.application.scoreAchievements ?? ''),
    String(selectedDraft?.suggestedScores.commanderOpinion ?? selected.application.commanderOpinionScore ?? ''),
  ] : ['', '', '', '', ''];
  const reasons = selectedDraft ? [
    selectedDraft.rationale.discipline,
    selectedDraft.rationale.reason,
    selectedDraft.rationale.dutyHistory,
    selectedDraft.rationale.achievements,
    selectedDraft.rationale.commanderOpinion,
  ] : ['', '', '', '', ''];
  const [decisionComment, setDecisionComment] = useState('');
  const [busyStage1, setBusyStage1] = useState(false);
  const [stage1Feedback, setStage1Feedback] = useState('');
  const [busyStage2, setBusyStage2] = useState(false);
  const [stage2Feedback, setStage2Feedback] = useState('');
  const [undoReason, setUndoReason] = useState('');
  const [undoFeedback, setUndoFeedback] = useState('');
  const [busyUndo, setBusyUndo] = useState(false);

  async function decideStage1(authorize: boolean) {
    if (!selected) return;
    if (decisionComment.trim().length < 5) {
      setStage1Feedback('인가·반려 사유를 5자 이상 입력하세요.');
      return;
    }
    setBusyStage1(true);
    setStage1Feedback('');
    try {
      const response = await fetch('/api/applications/' + selected.application.id + '/stage1-score', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorize, comment: decisionComment }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '1차 인가 처리에 실패했습니다.');
      const stage1Warnings = [
        data.accountAccessRevocationPending ? '신청자 계정 권한 회수가 완료되지 않았습니다.' : '',
        data.accountAccessAuditLogPending ? '계정 권한 회수 감사 로그 저장에 실패했습니다.' : '',
        data.auditLogPending ? '결재 감사 로그 저장에 실패했습니다.' : '',
      ].filter(Boolean);
      if (stage1Warnings.length) {
        setStage1Feedback(`인가·반려 결과는 저장되었습니다. ${stage1Warnings.join(' ')} 관리자 확인이 필요합니다.`);
        return;
      }
      window.location.reload();
    } catch (error) {
      setStage1Feedback(error instanceof Error ? error.message : '처리 중 오류가 발생했습니다.');
    } finally { setBusyStage1(false); }
  }

  async function decideStage2(decision: 'APPROVED' | 'REJECTED') {
    if (!selected) return;
    if (decisionComment.trim().length < 5) {
      setStage2Feedback('최종 인가·반려 사유를 5자 이상 입력하세요.');
      return;
    }
    setBusyStage2(true);
    setStage2Feedback('');
    try {
      const response = await fetch('/api/applications/' + selected.application.id + '/final-decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, comment: decisionComment.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '2차 최종 인가 처리에 실패했습니다.');
      const stage2Warnings = [
        data.accountAccessRevocationPending ? '신청자 계정 권한 회수가 완료되지 않았습니다.' : '',
        data.accountAccessAuditLogPending ? '계정 권한 회수 감사 로그 저장에 실패했습니다.' : '',
        data.auditLogPending ? '결재 감사 로그 저장에 실패했습니다.' : '',
      ].filter(Boolean);
      if (stage2Warnings.length) {
        setStage2Feedback(`최종 결재 결과는 저장되었습니다. ${stage2Warnings.join(' ')} 관리자 확인이 필요합니다.`);
        return;
      }
      window.location.reload();
    } catch (error) {
      setStage2Feedback(error instanceof Error ? error.message : '처리 중 오류가 발생했습니다.');
    } finally {
      setBusyStage2(false);
    }
  }

  async function undoFinalDecision() {
    if (!selected) return;
    if (undoReason.trim().length < 5) { setUndoFeedback('취소 사유를 5자 이상 입력하세요.'); return; }
    setBusyUndo(true); setUndoFeedback('');
    try {
      const response = await fetch('/api/applications/' + selected.application.id + '/final-decision/undo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: undoReason.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '최종 결재 취소에 실패했습니다.');
      if (data.accountAccessRestorePending || data.accountAccessAuditLogPending) {
        setUndoFeedback(data.accountAccessRestorePending
          ? '최종 결재는 취소됐으나 기존 계정 접근 상태 복구 일부가 완료되지 않았습니다. 관리자 확인이 필요합니다.'
          : '최종 결재는 취소됐으나 계정 접근 복구 감사 로그 저장에 실패했습니다. 관리자 확인이 필요합니다.');
        return;
      }
      if (data.auditLogPending) {
        setUndoFeedback('최종 결재는 취소됐으나 감사 로그 저장에 실패했습니다. 관리자 확인이 필요합니다.');
        return;
      }
      window.location.reload();
    } catch (error) {
      setUndoFeedback(error instanceof Error ? error.message : '처리 중 오류가 발생했습니다.');
    } finally { setBusyUndo(false); }
  }

  const reportText = selected
    ? generatePersonnelReportText(selected.application, selected.interview)
    : '';

  async function handleCopy() {
    if (!reportText) return;
    await navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload() {
    if (!selected) return;
    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected.application.documentNumber}_${selected.application.robloxNickname}_육본인사보고.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#dce1da] pb-5">
        <p className="text-xs font-semibold tracking-wider text-[#627068]">
          처장 / 부장 최종 인가 및 공식 문서 발령
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#17201c]">
          최종 심의 인가 · 육본 인사보고 출력 센터
        </h1>
        <p className="mt-1 text-sm text-[#4a5750]">
          1차 AI 평가 인가 대기, 2차 심의 완료 및 최종 인가 건의 육군본부 보고 문서를 생성·복사·다운로드할 수 있습니다.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-[#dce1da] bg-white p-10 text-center text-sm text-[#606e66]">
          최종 인가 대기 또는 결재 완료된 진급 심의 건이 아직 없습니다.
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-12">
          <section className="no-print space-y-2 rounded-lg border border-[#dce1da] bg-white p-4 xl:col-span-5">
            <h2 className="flex items-center gap-2 border-b border-[#ebeee9] pb-2.5 text-sm font-bold text-[#17201c]">
              <FileSpreadsheet className="h-4 w-4 text-[#1c3127]" />
              최종 인가 대상 및 완료 목록 ({rows.length}건)
            </h2>
            <div className="space-y-2 pt-1">
              {rows.map(({ application: app }) => {
                const total = Number(
                  (((app.stage1Total || app.stage1AiDraft?.suggestedTotal || 0)) + (app.stage2FinalScore || 0)).toFixed(1)
                );
                const isSelected = selected?.application.id === app.id;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(app.id);
                      setDecisionComment('');
                      setUndoReason('');
                      setUndoFeedback('');
                      setStage1Feedback('');
                      setStage2Feedback('');
                    }}
                    className={`w-full rounded-md border p-3.5 text-left transition ${
                      isSelected
                        ? 'border-[#1c3127] bg-[#f2f6f3]'
                        : 'border-[#e3e7e0] bg-white hover:bg-[#f9faf8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[#606e66]">
                        {app.documentNumber}
                      </span>
                      <StatusBadge status={app.status} />
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-[#17201c]">
                      {app.robloxNickname} ({app.currentRank} → {app.targetRank})
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs text-[#54625a]">
                      <span>{app.unitName}</span>
                      <span className="font-mono font-semibold text-[#1c3127]">
                        총점 {total.toFixed(1)} / 100
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {selected?.application.stage1AiDraft && ['STAGE1_REVIEWING', 'STAGE1_SUBMITTED'].includes(selected.application.status) && (
            <section className="space-y-4 rounded-lg border border-[#c8d5ca] bg-white p-5 xl:col-span-12">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebeee9] pb-3">
                <div><h2 className="text-base font-bold text-[#17201c]">1차 AI 평가 최종 인가 · 반려</h2>
                <p className="mt-1 text-xs text-[#54625a]">AI 합격·불합격 권고 모두 처장·부장의 최종 인가 또는 판정 반려를 거쳐야 합니다. AI 점수만으로 자동 탈락시키지 않습니다.</p></div>
                <span className="rounded bg-[#eef2ed] px-2 py-1 text-xs font-semibold">AI 평가 점수 {selected.application.stage1AiDraft.suggestedTotal}/50</span>
              </div>
              <div className={`rounded-md border p-3 text-sm ${selected.application.stage1AiDraft.suggestedTotal >= 35 ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'}`}>
                <strong>AI 판정 권고: {selected.application.stage1AiDraft.suggestedTotal >= 35 ? '합격 권고' : '불합격 권고'}</strong>
                <p className="mt-1 text-xs leading-5">
                  {selected.application.stage1AiDraft.suggestedTotal >= 35
                    ? '기준 점수 35점 이상입니다. 인가하면 2차 구술 면접이 개방됩니다.'
                    : '기준 점수 35점 미만입니다. 이 점수만으로 자동 탈락하지 않으며, 처장·부장이 불합격 권고를 인가해야 1차 미통과가 확정됩니다.'}
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {([['징계 사항',5],['진급 신청 사유',10],['직무 수행 이력',10],['전입 후 업무 성과',15],['부대장 종합의견',10]] as [string,number][]).map(([label,max],index) => (
                  <div key={label} className="rounded border border-[#e3e7e0] p-3">
                    <div className="flex justify-between text-sm font-semibold"><label>{label}</label><span className="text-xs text-[#66736b]">최대 {max}점</span></div>
                    <input disabled type="number" min="0" max={max} step="0.5" value={scores[index]} className="mt-2 w-full rounded border border-[#cfd7ce] px-3 py-2 text-sm" />
                    <textarea disabled rows={3} value={reasons[index]} placeholder="AI 평가 근거" className="mt-2 w-full rounded border border-[#cfd7ce] px-3 py-2 text-xs" />
                  </div>
                ))}
              </div>
              <div className="rounded-md border border-[#dce4dc] bg-[#f8faf7] p-3">
                <p className="text-sm font-bold text-[#1c3127]">AI 평가 합계: {selected.application.stage1AiDraft.suggestedTotal} / 50점</p>
                <p className="mt-1 text-xs text-[#58665d]">평가 점수와 항목별 근거는 AI가 생성한 원본으로 보존됩니다. 심의관은 점수를 변경하지 않고 인가 또는 반려만 수행합니다.</p>
              </div>
              <div className="border-t border-[#ebeee9] pt-3">
                <label className="text-xs font-semibold">최종 인가·반려 의견</label>
                <textarea rows={2} value={decisionComment} onChange={e => setDecisionComment(e.target.value)} placeholder="사유를 5자 이상 입력하세요." className="mt-1 w-full rounded border border-[#cfd7ce] px-3 py-2 text-sm" />
                {stage1Feedback && <p className="mt-2 text-xs text-rose-700">{stage1Feedback}</p>}
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={busyStage1} onClick={() => decideStage1(true)} className="rounded bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{selected.application.stage1AiDraft.suggestedTotal >= 35 ? 'AI 합격 권고 인가 · 2차 면접 개방' : 'AI 불합격 권고 인가 · 1차 미통과 확정'}</button>
                  <button type="button" disabled={busyStage1} onClick={() => decideStage1(false)} className="rounded border border-rose-300 px-4 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">AI 평가 판정 반려 · 재심사</button>
                </div>
              </div>
            </section>
          )}

          {selected && (
            selected.application.status === 'APPROVED' &&
            selected.application.finalDecision === 'APPROVED' &&
            (
              Number(selected.application.stage1Total ?? selected.application.stage1AiDraft?.suggestedTotal ?? 0) < STAGE1_PASS_CUTOFF ||
              Number(selected.application.stage2FinalScore ?? selected.interview?.aiDraftScore ?? 0) < STAGE2_PASS_CUTOFF ||
              Number(selected.application.stage1Total ?? selected.application.stage1AiDraft?.suggestedTotal ?? 0) +
                Number(selected.application.stage2FinalScore ?? selected.interview?.aiDraftScore ?? 0) < TOTAL_PASS_CUTOFF
            )
          ) && (
            <section className="space-y-3 rounded-lg border border-rose-300 bg-rose-50 p-5 xl:col-span-12">
              <div>
                <h2 className="text-base font-bold text-rose-900">기존 인가 오류 · 점수 기준 미달</h2>
                <p className="mt-1 text-sm leading-6 text-rose-800">
                  이 기록은 이미 승인 처리되어 있으나 현재 진급 기준(1차 {STAGE1_PASS_CUTOFF}점, 2차 {STAGE2_PASS_CUTOFF}점, 총점 {TOTAL_PASS_CUTOFF}점)을 충족하지 못한 경우에만 정정 대상입니다.
                  잘못 발급된 인가를 정정하려면 아래 사유를 입력하고 반려 처리하세요.
                </p>
              </div>
              <p className="font-mono text-sm font-bold text-rose-900">
                합산 {Number(selected.application.stage1Total || selected.application.stage1AiDraft?.suggestedTotal || 0) +
                  Number(selected.application.stage2FinalScore ?? selected.interview?.aiDraftScore ?? 0)} / 100점
              </p>
              <textarea rows={2} value={decisionComment} onChange={e => setDecisionComment(e.target.value)}
                placeholder="기준 미달 승인 정정 사유를 5자 이상 입력하세요."
                className="w-full rounded border border-rose-300 bg-white px-3 py-2 text-sm" />
              {stage2Feedback && <p className="text-xs text-rose-800">{stage2Feedback}</p>}
              <button type="button" disabled={busyStage2} onClick={() => decideStage2('REJECTED')}
                className="rounded bg-rose-800 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                기존 잘못된 인가 취소 및 최종 반려
              </button>
            </section>
          )}

          {selected && ['FINAL_APPROVAL_PENDING', 'STAGE2_FAILED'].includes(selected.application.status) && (
            <section className="space-y-4 rounded-lg border border-[#c8d5ca] bg-white p-5 xl:col-span-12">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebeee9] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#17201c]">2차 AI 평가 최종 인가 · 반려</h2>
                  <p className="mt-1 text-xs text-[#54625a]">AI는 점수와 통과 권고만 제시합니다. 최종 진급 여부는 처장·부장이 직접 인가 또는 반려해야 합니다.</p>
                </div>
                <span className="rounded bg-[#eef2ed] px-2 py-1 text-xs font-semibold">
                  2차 AI 점수 {selected.application.stage2FinalScore ?? selected.interview?.aiDraftScore ?? '평가 기록 없음'} / 50점
                </span>
              </div>
              {selected.interview?.aiDraftSummary && (
                <div className="rounded border border-[#e3e7e0] bg-[#fbfcfa] p-3 text-sm leading-6 text-[#46534b]">
                  {selected.interview.aiDraftSummary}
                </div>
              )}
              <div>
                <label className="text-xs font-semibold">처장 / 부장 최종 인가·반려 의견 *</label>
                <textarea rows={3} value={decisionComment} onChange={e => setDecisionComment(e.target.value)} placeholder="최종 인가 또는 반려 사유를 5자 이상 입력하세요." className="mt-1 w-full rounded border border-[#cfd7ce] px-3 py-2 text-sm" />
              </div>
              {stage2Feedback && <p className="text-xs text-rose-700">{stage2Feedback}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busyStage2} onClick={() => decideStage2('APPROVED')} className="rounded bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                  {busyStage2 ? '처리 중…' : '2차 최종 인가 및 발령번호 발급'}
                </button>
                <button type="button" disabled={busyStage2} onClick={() => decideStage2('REJECTED')} className="rounded border border-rose-300 px-4 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">
                  2차 최종 반려
                </button>
              </div>
            </section>
          )}

          {selected && ['APPROVED', 'REJECTED'].includes(selected.application.status) && (
            <section className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-5 xl:col-span-12">
              <div>
                <h2 className="text-base font-bold text-amber-950">최종 인가·반려 취소 및 재심의</h2>
                <p className="mt-1 text-sm leading-6 text-amber-900">최종 결재를 취소하고 기존 평가 자료를 보존한 채 재심의 대기로 되돌립니다. 최종 반려로 차단된 신청자 계정과 해당 화이트리스트 권한 복구도 함께 시도합니다. 처장·부장 전용 기능입니다.</p>
              </div>
              <textarea rows={2} value={undoReason} onChange={(e) => setUndoReason(e.target.value)} placeholder="최종 결재 취소 사유를 5자 이상 입력하세요." className="w-full rounded border border-amber-300 bg-white px-3 py-2 text-sm" />
              {undoFeedback && <p className="text-xs text-rose-800">{undoFeedback}</p>}
              <button type="button" disabled={busyUndo} onClick={undoFinalDecision} className="rounded bg-amber-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                {busyUndo ? '취소 처리 중…' : '최종 인가·반려 취소 후 재심의'}
              </button>
            </section>
          )}

          {selected && selected.interview?.aiDraftBreakdown?.questionScores?.length && ['STAGE2_FAILED', 'FINAL_APPROVAL_PENDING', 'APPROVED', 'REJECTED'].includes(selected.application.status) && (
            <Stage2ScoreCorrection key={selected.application.id} application={selected.application} interview={selected.interview} />
          )}

          {selected && ['STAGE1_REVIEWING', 'STAGE1_FAILED', 'STAGE2_FAILED', 'STAGE2_INTERVIEW_PENDING', 'STAGE2_INTERVIEW_IN_PROGRESS', 'STAGE2_REVIEW_PENDING', 'FINAL_APPROVAL_PENDING', 'APPROVED', 'REJECTED'].includes(selected.application.status) && (
            <Stage1ScoreCorrection key={selected.application.id} application={selected.application} />
          )}

          <section className="rounded-lg border border-[#dce1da] bg-white p-5 xl:col-span-7">
            {selected && (
              <>
                <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#ebeee9] pb-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#17201c]">
                      육본 인사보고서 미리보기
                    </h2>
                    <p className="text-xs text-[#54625a]">
                      최종 승인/반려 결재는 상세 심의철 화면에서 진행할 수 있습니다.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/applications/${selected.application.id}`}
                      className="rounded bg-[#1c3127] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14241c]"
                    >
                      결재 화면 이동
                    </Link>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1 rounded border border-[#cfd7ce] px-3 py-1.5 text-xs font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copied ? '복사됨' : '복사'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1 rounded border border-[#cfd7ce] px-3 py-1.5 text-xs font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      다운로드
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 rounded border border-[#cfd7ce] px-3 py-1.5 text-xs font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      인쇄
                    </button>
                  </div>
                </div>

                <pre className="mt-4 overflow-x-auto rounded-md border border-[#dce1da] bg-[#fbfcfa] p-4 font-mono text-xs leading-relaxed text-[#17201c]">
                  {reportText}
                </pre>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
