'use client';

import { useState } from 'react';
import { History } from 'lucide-react';
import type { AuditLog } from '@/types/domain';
import { RoleBadge } from '@/components/RoleBadge';

export function AuditLogTable({ logs }: { logs: AuditLog[] }) {
  const [filterAction, setFilterAction] = useState('ALL');
  const actions = Array.from(new Set(logs.map((l) => l.action)));

  const visibleLogs =
    filterAction === 'ALL'
      ? logs
      : logs.filter((log) => log.action === filterAction);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#dce1da] pb-5">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#627068]">
            불변 보안 감사 추적 (Append-Only Audit Trail)
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#17201c]">
            진급 심의 감사 로그
          </h1>
          <p className="mt-1 text-sm text-[#4a5750]">
            화이트리스트 등록, 점수 수정, 상태 변경, 최종 인가 처리의 행위자와 변경 전/후 값을 영구 보존합니다.
          </p>
        </div>

        <select
          value={filterAction}
          onChange={(e) => setFilterAction(e.target.value)}
          className="rounded-md border border-[#cfd7ce] bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#1c3127]"
        >
          <option value="ALL">전체 이벤트 ({logs.length})</option>
          {actions.map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </select>
      </div>

      <section className="rounded-lg border border-[#dce1da] bg-white">
        <div className="flex items-center gap-2 border-b border-[#ebeee9] px-5 py-3.5">
          <History className="h-4 w-4 text-[#1c3127]" />
          <h2 className="text-sm font-bold text-[#17201c]">최근 감사 기록</h2>
        </div>

        <div className="divide-y divide-[#eef1ec]">
          {visibleLogs.map((log) => (
            <div key={log.id} className="space-y-2 px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#edf1ee] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1c3127]">
                    {log.action}
                  </span>
                  <RoleBadge role={log.actorRole} />
                  <span className="text-xs font-semibold text-[#17201c]">
                    {log.actorName}
                  </span>
                </div>
                <span className="font-mono text-xs text-[#64726a]">
                  {new Date(log.createdAt).toLocaleString('ko-KR', {
                    timeZone: 'Asia/Seoul',
                  })}
                </span>
              </div>

              <p className="text-sm text-[#26332c]">{log.summary}</p>

              {(log.beforeData || log.afterData) && (
                <div className="grid gap-2 pt-1 font-mono text-[11px] sm:grid-cols-2">
                  <div className="rounded border border-[#ecefe9] bg-[#f9faf8] p-2.5 text-[#54625a]">
                    <p className="mb-1 font-semibold text-[#6c7a72]">변경 전 (Before)</p>
                    <pre className="overflow-x-auto whitespace-pre-wrap">
                      {log.beforeData ? JSON.stringify(log.beforeData, null, 2) : 'null'}
                    </pre>
                  </div>
                  <div className="rounded border border-[#dde5df] bg-[#f4f8f5] p-2.5 text-[#1c3127]">
                    <p className="mb-1 font-semibold">변경 후 (After)</p>
                    <pre className="overflow-x-auto whitespace-pre-wrap">
                      {log.afterData ? JSON.stringify(log.afterData, null, 2) : 'null'}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
