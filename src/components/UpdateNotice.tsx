'use client';

import { useEffect, useState } from 'react';
import { Bell, CalendarDays, Check, Sparkles, Wrench, X } from 'lucide-react';

const CURRENT_UPDATE = '2026-12-13';
const STORAGE_KEY = 'roka-personnel-command-seen-update';

const updates = [
  {
    date: '2026. 12. 13.',
    version: '운영 업데이트',
    title: '업데이트 사항 창 추가',
    category: '신규 기능',
    description: '상단 메뉴에서 업데이트 내역을 언제든 확인할 수 있습니다.',
    details: [
      '새로운 업데이트가 배포되면 접속 시 안내 창이 자동으로 표시됩니다.',
      '업데이트 창을 닫은 뒤에도 상단의 업데이트 버튼으로 다시 확인할 수 있습니다.',
      '신규 기능, 개선 사항, 오류 수정 내역을 날짜별로 확인할 수 있는 구조를 마련했습니다.',
    ],
    icon: Sparkles,
  },
];

export function UpdateNotice() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);

  useEffect(() => {
    try {
      const seen = window.localStorage.getItem(STORAGE_KEY);
      if (seen !== CURRENT_UPDATE) {
        setUnread(true);
        setOpen(true);
      }
    } catch {
      // 브라우저 저장소를 사용할 수 없는 환경에서도 수동으로 창을 열 수 있습니다.
    }
  }, []);

  function closeNotice() {
    setOpen(false);
    setUnread(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, CURRENT_UPDATE);
    } catch {
      // 저장 실패 시에도 현재 화면에서는 정상적으로 닫습니다.
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative inline-flex items-center gap-2 rounded border border-[#496052] px-3 py-2 text-xs font-semibold text-[#e4ebe6] transition hover:bg-[#294235]"
        aria-label="업데이트 사항 열기"
      >
        <Bell className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">업데이트 사항</span>
        {unread && (
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[#1c3127] bg-[#e7c36f]" />
        )}
      </button>

      {open && (
        <div
          className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-[#101a14]/65 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeNotice();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="update-notice-title"
            className="max-h-[min(760px,90vh)] w-full max-w-2xl overflow-hidden rounded-xl border border-[#dce1da] bg-[#fdfefd] shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[#e5e9e3] bg-[#1c3127] px-5 py-5 text-white sm:px-7">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.2em] text-[#c6d2ca]">
                  ROKA PERSONNEL COMMAND
                </p>
                <h2 id="update-notice-title" className="mt-1 text-xl font-bold">
                  업데이트 사항
                </h2>
                <p className="mt-1 text-xs text-[#d0dbd3]">
                  시스템의 신규 기능과 개선 내역을 확인할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={closeNotice}
                className="rounded p-2 text-[#e1e9e3] transition hover:bg-white/10"
                aria-label="업데이트 창 닫기"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[calc(90vh-150px)] space-y-5 overflow-y-auto px-5 py-6 sm:px-7">
              {updates.map((update) => {
                const Icon = update.icon;
                return (
                  <article key={update.date} className="relative pl-5">
                    <div className="absolute bottom-0 left-0 top-1 w-px bg-[#dce4dc]" />
                    <div className="absolute left-[-5px] top-1 h-3 w-3 rounded-full border-2 border-[#1c3127] bg-white" />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64726a]">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {update.date}
                      </span>
                      <span className="rounded bg-[#eaf0eb] px-2 py-1 text-[10px] font-semibold text-[#1c5136]">
                        {update.category}
                      </span>
                      <span className="text-[10px] font-medium text-[#7b877f]">
                        {update.version}
                      </span>
                    </div>
                    <div className="mt-3 rounded-lg border border-[#e1e7e0] bg-white p-4 sm:p-5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#eef3ee] text-[#1c5136]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <h3 className="text-sm font-bold text-[#17201c]">{update.title}</h3>
                      </div>
                      <p className="mt-3 text-xs leading-6 text-[#4a5750]">
                        {update.description}
                      </p>
                      <ul className="mt-3 space-y-2">
                        {update.details.map((detail) => (
                          <li key={detail} className="flex items-start gap-2 text-xs leading-5 text-[#536158]">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#477557]" />
                            <span>{detail}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#e5e9e3] bg-[#f8faf7] px-5 py-4 sm:px-7">
              <p className="text-[10px] text-[#77837b]">
                변경 사항은 실제 배포 버전을 기준으로 안내됩니다.
              </p>
              <button
                type="button"
                onClick={closeNotice}
                className="inline-flex shrink-0 items-center gap-2 rounded-md bg-[#1c3127] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#14241c]"
              >
                확인
                <Wrench className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
