import type { Metadata } from 'next';
import { IBM_Plex_Mono, Noto_Sans_KR } from 'next/font/google';
import './globals.css';

const notoSansKr = Noto_Sans_KR({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-sans-kr',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
});

const newSystemUrl = 'https://roka-personnel-command.kimroka.workers.dev/';

export const metadata: Metadata = {
  title: '시스템 이전 안내 | 육군인사참모부',
  description:
    '육군인사참모부 진급 심의 시스템이 새로운 주소로 이전되었습니다. 새 시스템 주소를 이용해 주시기 바랍니다.',
};

export default function RootLayout() {
  return (
    <html lang="ko" className={`${notoSansKr.variable} ${ibmPlexMono.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#101912] px-5 py-12 text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(rgba(194, 170, 112, 0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(194, 170, 112, 0.12) 1px, transparent 1px)',
              backgroundSize: '42px 42px',
            }}
          />
          <section className="relative w-full max-w-4xl border border-[#8d805c]/70 bg-[#17231b] shadow-[0_30px_100px_rgba(0,0,0,0.5)]">
            <div className="h-2 w-full bg-[#b89b58]" />
            <div className="px-6 py-10 sm:px-12 sm:py-14">
              <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-5">
                <p className="text-sm font-bold tracking-[0.22em] text-[#d6c28f]">
                  ROKA PERSONNEL COMMAND
                </p>
                <span className="border border-[#b89b58]/60 px-3 py-1 text-xs font-semibold tracking-widest text-[#e4d4a8]">
                  SYSTEM NOTICE
                </span>
              </div>

              <div className="mb-5 inline-flex items-center gap-2 border border-amber-300/40 bg-amber-300/10 px-4 py-2 text-sm font-bold tracking-wider text-amber-200">
                <span aria-hidden="true" className="text-lg">!</span>
                서비스 이전 완료
              </div>

              <h1 className="text-4xl font-black leading-tight tracking-tight sm:text-6xl">
                시스템 이용 주소가
                <br />
                <span className="text-[#d6bd7b]">변경되었습니다.</span>
              </h1>

              <p className="mt-7 max-w-2xl text-base leading-8 text-white/75 sm:text-lg">
                육군인사참모부 진급 심의 및 인사 시스템은 새로운 주소로 이전되었습니다.
                <strong className="font-bold text-white"> 기존 사이트에서는 더 이상 업무를 진행하지 않습니다.</strong>
                아래 새 시스템 바로가기를 눌러 이동해 주시기 바랍니다.
              </p>

              <div className="mt-10 border border-[#b89b58]/50 bg-black/20 p-5 sm:p-7">
                <p className="mb-3 text-xs font-bold tracking-[0.2em] text-[#d6c28f]">
                  NEW SYSTEM ADDRESS
                </p>
                <p className="mb-6 break-all font-mono text-sm leading-7 text-white/90 sm:text-base">
                  roka-personnel-command.kimroka.workers.dev
                </p>
                <a
                  href={newSystemUrl}
                  className="flex min-h-16 w-full items-center justify-center gap-3 bg-[#c2a66a] px-6 py-4 text-center text-lg font-black text-[#172018] transition hover:bg-[#d4bc87] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#e6d39f]"
                >
                  새 육군인사참모부 시스템 바로가기
                  <span aria-hidden="true" className="text-2xl">↗</span>
                </a>
              </div>

              <div className="mt-8 border-l-4 border-[#b89b58] pl-4 text-sm leading-7 text-white/60">
                <p className="font-bold text-white/80">안내 사항</p>
                <p>
                  기존 사이트의 로그인·신청·심의 메뉴는 사용하지 마십시오.
                  모든 업무는 새 시스템에서 진행해 주시기 바랍니다.
                </p>
              </div>
            </div>
            <footer className="border-t border-white/10 bg-black/20 px-6 py-4 text-center text-xs tracking-wide text-white/40">
              ROKA PERSONNEL COMMAND · LEGACY SITE
            </footer>
          </section>
        </main>
      </body>
    </html>
  );
}
