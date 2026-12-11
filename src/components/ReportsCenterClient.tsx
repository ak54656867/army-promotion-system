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

export function ReportsCenterClient({ rows }: { rows: ReportRow[] }) {
  const [selectedId, setSelectedId] = useState<string>(rows[0]?.application.id ?? '');
  const [copied, setCopied] = useState(false);

  const selected = rows.find((r) => r.application.id === selectedId) ?? rows[0] ?? null;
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
                    onClick={() => setSelectedId(app.id)}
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
