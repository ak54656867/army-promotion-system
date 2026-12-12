'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  UserPlus,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import type { UserProfile } from '@/types/domain';
import {
  canMakeFinalDecision,
  canManageWhitelist,
  canViewAuditLogs,
  ROLE_LABELS,
} from '@/lib/constants';
import { RoleBadge } from '@/components/RoleBadge';
import { UpdateNotice } from '@/components/UpdateNotice';

interface AppShellProps {
  user: UserProfile;
  demoMode: boolean;
  repositoryMode: 'supabase' | 'demo';
  demoUsers: UserProfile[];
  children: React.ReactNode;
}

export function AppShell({
  user,
  demoMode,
  repositoryMode,
  demoUsers,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [switching, setSwitching] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    {
      href: '/',
      label: '통합 심의 현황',
      icon: LayoutDashboard,
      visible: true,
    },
    {
      href: '/whitelist',
      label: '대상자 화이트리스트',
      icon: UserCheck,
      visible: canManageWhitelist(user.role),
    },
    {
      href: '/apply',
      label: '1차 진급 서류 접수',
      icon: FileText,
      visible: user.role === 'applicant',
    },
    {
      href: '/reports',
      label: '최종 인가 · 인사보고',
      icon: FileSpreadsheet,
      visible: canMakeFinalDecision(user.role) || user.role === 'reviewer',
    },
    {
      href: '/audit',
      label: '보안 · 감사 로그',
      icon: History,
      visible: canViewAuditLogs(user.role),
    },
    {
      href: '/account-requests',
      label: '계정 가입 신청 관리',
      icon: UserPlus,
      visible: user.role === 'department_head' || user.role === 'personnel_review_chief',
    },
  ].filter((item) => item.visible);

  async function handleSignOut() {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    });
    if (!response.ok) {
      window.alert('로그아웃에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    router.replace('/login');
    router.refresh();
  }

  async function handleRoleSwitch(userId: string) {
    setSwitching(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f5f2] text-[#17201c]">
      {/* 상단 기관 헤더 */}
      <header className="no-print sticky top-0 z-30 border-b border-[#2a4236] bg-[#1c3127] text-[#f5f6f3]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="rounded p-1.5 text-[#d6dfd9] hover:bg-[#274034] lg:hidden"
              aria-label="메뉴 열기"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link href="/" className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded border border-[#8f6f32]/60 bg-[#253e32] text-[#e7cf98]">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-medium tracking-wider text-[#b7c6bd]">
                  대한민국 육군본부 · ROKA PERSONNEL COMMAND
                </p>
                <p className="text-sm font-bold tracking-tight text-white sm:text-base">
                  육군인사참모부 진급 심의 통합 시스템
                </p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <UpdateNotice />
            <span
              className={`hidden items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium md:inline-flex ${
                repositoryMode === 'supabase'
                  ? 'border-emerald-700 bg-emerald-950/60 text-emerald-200'
                  : 'border-[#8f6f32]/60 bg-[#2a3f34] text-[#f0dca9]'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              {repositoryMode === 'supabase' ? 'Supabase 운영 DB 연동' : '로컬 시연 저장소 (데모)'}
            </span>

            {demoMode && demoUsers.length > 0 && (
              <div className="flex items-center gap-2">
                <label htmlFor="demo-role-switcher" className="sr-only">
                  역할 전환 (시연 모드)
                </label>
                <select
                  id="demo-role-switcher"
                  value={user.id}
                  disabled={switching}
                  onChange={(e) => handleRoleSwitch(e.target.value)}
                  className="max-w-[190px] rounded border border-[#3a5748] bg-[#14241c] px-2.5 py-1.5 text-xs font-medium text-[#f4f5f2] outline-none focus:border-[#c8a966] sm:max-w-[240px]"
                >
                  {demoUsers.map((demoUser) => (
                    <option key={demoUser.id} value={demoUser.id}>
                      [{ROLE_LABELS[demoUser.role]}] {demoUser.displayName} ({demoUser.unitName})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button type="button" onClick={handleSignOut} className="inline-flex items-center gap-1.5 rounded border border-[#496052] px-3 py-2 text-xs font-semibold text-[#e4ebe6] hover:bg-[#294235]">
              <LogOut className="h-3.5 w-3.5" /> 로그아웃
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px]">
        {/* 좌측 네비게이션 */}
        <aside
          className={`no-print fixed inset-y-16 left-0 z-20 w-64 border-r border-[#dce1da] bg-white px-4 py-6 transition-transform lg:static lg:block lg:min-h-[calc(100vh-4rem)] lg:translate-x-0 ${
            mobileOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full'
          }`}
        >
          <div className="mb-6 rounded-md border border-[#e3e7e0] bg-[#f8f9f7] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5c6a62]">현재 접속 권한</span>
              <RoleBadge role={user.role} />
            </div>
            <p className="mt-2 text-sm font-bold text-[#17201c]">{user.displayName}</p>
            <p className="mt-0.5 text-xs text-[#54625a]">
              {user.unitName} · {user.currentRank}
            </p>
            {user.robloxNickname && (
              <p className="mt-1.5 border-t border-[#e5e8e2] pt-1.5 font-mono text-[11px] text-[#606e66]">
                ROBLOX: {user.robloxNickname}
              </p>
            )}
          </div>

          <nav aria-label="주 메뉴" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#1c3127] text-white'
                      : 'text-[#314038] hover:bg-[#eef2ed] hover:text-[#17201c]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-8 rounded-md border border-[#e4dfd3] bg-[#faf7f0] p-3 text-xs leading-relaxed text-[#5c4b27]">
            <p className="font-semibold text-[#75561f]">보안 운영 수칙</p>
            <p className="mt-1">
              디스코드 웹훅 및 AI·DB 시크릿은 서버 환경변수로만 격리되며, 모든 점수 변경·인가 이력은 감사 로그에 영구 기록됩니다.
            </p>
          </div>
        </aside>

        {/* 메인 컨텐츠 */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
