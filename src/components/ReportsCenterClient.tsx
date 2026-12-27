'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Copy, Download, FileSpreadsheet, Printer } from 'lucide-react';
import type { InterviewSession, PromotionApplication } from '@/types/domain';
import { generatePersonnelReportText } from '@/lib/report/personnel-report';
import { StatusBadge } from '@/components/StatusBadge';

interface ReportRow {
  application: PromotionApplication;
  interview: InterviewSession | null;
}

export function ReportsCenterClient({ rows, canEditScores }: { rows: ReportRow[]; canEditScores: boolean }) {
  const [selectedId, setSelectedId] = useState<string>(rows[0]?.application.id ?? '');
  const [copied, setCopied] = useState(false);
  const [editingScores, setEditingScores] = useState(false);
  const [savingScores, setSavingScores] = useState(false);
  const [scoreError, setScoreError] = useState('');
  const [scoreSuccess, setScoreSuccess] = useState('');
  const [disciplineNotes, setDisciplineNotes] = useState(rows[0]?.application.disciplineRecordNotes ?? '');
  const [scoreDiscipline, setScoreDiscipline] = useState(String(rows[0]?.application.scoreDiscipline ?? 0));
  const [scoreReason, setScoreReason] = useState(String(rows[0]?.application.scoreReason ?? 0));
  const [scoreDutyHistory, setScoreDutyHistory] = useState(String(rows[0]?.application.scoreDutyHistory ?? 0));
  const [scoreAchievements, setScoreAchievements] = useState(String(rows[0]?.application.scoreAchievements ?? 0));
  const [commanderOpinionScore, setCommanderOpinionScore] = useState(String(rows[0]?.application.commanderOpinionScore ?? 0));
  const [stage1Comment, setStage1Comment] = useState(rows[0]?.application.stage1ReviewerComment ?? '');
  const [overrides, setOverrides] = useState<Record<string, PromotionApplication>>({});

  const selectedRow = rows.find((r) => r.application.id === selectedId) ?? rows[0] ?? null;
  const selected = selectedRow
    ? { ...selectedRow, application: overrides[selectedRow.application.id] ?? selectedRow.application }
    : null;
  const selectedApp = selected?.application ?? null;
  const canEditSelected = Boolean(
    canEditScores && selectedApp &&
    ['STAGE1_SUBMITTED', 'STAGE1_REVIEWING', 'STAGE1_FAILED', 'STAGE2_FAILED', 'STAGE2_INTERVIEW_PENDING', 'STAGE2_INTERVIEW_IN_PROGRESS', 'STAGE2_REVIEW_PENDING', 'FINAL_APPROVAL_PENDING', 'APPROVED', 'REJECTED'].includes(selectedApp.status)
  );

  function selectApplication(id: string, app: PromotionApplication) {
    setSelectedId(id);
    setEditingScores(false);
    setScoreError('');
    setScoreSuccess('');
    setDisciplineNotes(app.disciplineRecordNotes ?? '');
    setScoreDiscipline(String(app.scoreDiscipline ?? 0));
    setScoreReason(String(app.scoreReason ?? 0));
    setScoreDutyHistory(String(app.scoreDutyHistory ?? 0));
    setScoreAchievements(String(app.scoreAchievements ?? 0));
    setCommanderOpinionScore(String(app.commanderOpinionScore ?? 0));
    setStage1Comment(app.stage1ReviewerComment ?? '');
  }

  async function saveStage1Correction() {
    if (!selectedApp) return;
    if ([scoreDiscipline, scoreReason, scoreDutyHistory, scoreAchievements, commanderOpinionScore].some((v) => v.trim() === '') || stage1Comment.trim().length < 5) {
      setScoreError('5개 항목의 점수와 정정 사유를 입력하세요.');
      return;
    }
    setSavingScores(true);
    setScoreError('');
    setScoreSuccess('');
    try {
      const response = await fetch(`/api/applications/${selectedApp.id}/stage1-score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          disciplineRecordNotes: disciplineNotes,
          scoreDiscipline: Number(scoreDiscipline),
          scoreReason: Number(scoreReason),
          scoreDutyHistory: Number(scoreDutyHistory),
          scoreAchievements: Number(scoreAchievements),
          commanderOpinionScore: Number(commanderOpinionScore),
          stage1ReviewerComment: stage1Comment,
          finalizeStage1: false,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error ?? '1차 AI 점수 정정에 실패했습니다.');
      setOverrides((current) => ({ ...current, [selectedApp.id]: payload.application }));
      setScoreSuccess(`점수가 ${payload.application.stage1Total}/50점으로 정정되었습니다. 현재 심의 단계는 유지됩니다.`);
      setEditingScores(false);
    } catch (error) {
      setScoreError(error instanceof Error ? error.message : '점수 정정 중 오류가 발생했습니다.');
    } finally {
      setSavingScores(false);
    }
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
          2차 심의 완료 및 최종 인가 건의 육군본부 보고 문서를 생성·복사·다운로드할 수 있습니다.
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
                  ((app.stage1Total || 0) + (app.stage2FinalScore || 0)).toFixed(1)
                );
                const isSelected = selected?.application.id === app.id;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => selectApplication(app.id, app)}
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
                    {canEditSelected && (
                      <button
                        type="button"
                        onClick={() => { setEditingScores((value) => !value); setScoreError(''); setScoreSuccess(''); }}
                        className="rounded border border-amber-700 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                      >
                        {editingScores ? '점수 수정 닫기' : 'AI 점수 수정'}
                      </button>
                    )}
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

                {scoreSuccess && <p className="mt-3 rounded border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">{scoreSuccess}</p>}
                {editingScores && canEditSelected && selectedApp && (
                  <div className="no-print mt-4 space-y-4 rounded-md border-2 border-amber-300 bg-amber-50/60 p-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#17201c]">1차 AI 평가 점수 정정</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#54625a]">처장·부장 전용 기능입니다. 정정 사유와 항목별 점수를 저장하며 기존 심의 단계는 변경하지 않습니다. 원본 AI 평가 및 변경 이력은 감사로그에 남습니다.</p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-semibold text-[#314038]">징계 사항 (0~5점)
                        <input type="number" min="0" max="5" step="0.5" value={scoreDiscipline} onChange={(e) => setScoreDiscipline(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm" />
                      </label>
                      <label className="text-xs font-semibold text-[#314038]">진급 신청 사유 (0~10점)
                        <input type="number" min="0" max="10" step="0.5" value={scoreReason} onChange={(e) => setScoreReason(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm" />
                      </label>
                      <label className="text-xs font-semibold text-[#314038]">직무 수행 이력 (0~10점)
                        <input type="number" min="0" max="10" step="0.5" value={scoreDutyHistory} onChange={(e) => setScoreDutyHistory(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm" />
                      </label>
                      <label className="text-xs font-semibold text-[#314038]">전입 후 업무 성과 (0~15점)
                        <input type="number" min="0" max="15" step="0.5" value={scoreAchievements} onChange={(e) => setScoreAchievements(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm" />
                      </label>
                      <label className="text-xs font-semibold text-[#314038]">지휘관 종합 의견 (0~10점)
                        <input type="number" min="0" max="10" step="0.5" value={commanderOpinionScore} onChange={(e) => setCommanderOpinionScore(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm" />
                      </label>
                    </div>
                    <label className="block text-xs font-semibold text-[#314038]">징계 기록 확인 메모
                      <input value={disciplineNotes} onChange={(e) => setDisciplineNotes(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 text-sm" />
                    </label>
                    <label className="block text-xs font-semibold text-[#314038]">점수 정정 근거 및 의견 (5자 이상)
                      <textarea rows={3} value={stage1Comment} onChange={(e) => setStage1Comment(e.target.value)} className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 text-sm" />
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#1c3127]">정정 후 합계: {(Number(scoreDiscipline || 0) + Number(scoreReason || 0) + Number(scoreDutyHistory || 0) + Number(scoreAchievements || 0) + Number(commanderOpinionScore || 0)).toFixed(1)} / 50점</p>
                      <button type="button" disabled={savingScores} onClick={saveStage1Correction} className="rounded bg-[#1c3127] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{savingScores ? '저장 중...' : '수정한 AI 점수 저장'}</button>
                    </div>
                    {scoreError && <p className="text-xs font-semibold text-rose-700">{scoreError}</p>}
                  </div>
                )}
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
