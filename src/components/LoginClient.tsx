'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, Shield, Users } from 'lucide-react';
import type { UserProfile } from '@/types/domain';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/lib/constants';
import { RoleBadge } from '@/components/RoleBadge';

interface LoginClientProps {
  demoMode: boolean;
  supabaseReady: boolean;
  demoUsers: UserProfile[];
  currentUserId: string | null;
}

export function LoginClient({
  demoMode,
  supabaseReady,
  demoUsers,
  currentUserId,
}: LoginClientProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSupabaseLogin(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setMessage('Supabase 환경변수가 아직 설정되지 않았습니다. 아래 시연 역할 로그인을 이용하세요.');
      return;
    }

    setLoading(true);
    setMessage(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setMessage(`로그인 실패: ${error.message}`);
      return;
    }
    router.push('/');
    router.refresh();
  }

  async function handleDiscordOAuth() {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setMessage('Supabase가 연동된 운영 환경에서 Discord OAuth 로그인을 사용할 수 있습니다.');
      return;
    }

    await supabase.auth.signInWithOAuth({
      provider: 'discord',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
  }

  async function handleDemoSwitch(userId: string) {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        router.push('/');
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <div className="rounded-lg border border-[#2a4236] bg-[#1c3127] p-6 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded border border-[#8f6f32] bg-[#253e32] text-[#e7cf98]">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium tracking-wider text-[#b7c6bd]">
              ROKA PERSONNEL COMMAND · PROMOTION BOARD PORTAL
            </p>
            <h1 className="text-xl font-bold">육군인사참모부 진급 심의 통합 시스템 인증</h1>
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-12">
        {/* Supabase 실운영 로그인 */}
        <section className="space-y-4 rounded-lg border border-[#dce1da] bg-white p-6 md:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#ebeee9] pb-3">
            <KeyRound className="h-4 w-4 text-[#1c3127]" />
            <h2 className="text-sm font-bold text-[#17201c]">Supabase 계정 로그인</h2>
          </div>

          <p className="text-xs leading-relaxed text-[#54625a]">
            {supabaseReady
              ? 'Supabase Auth가 연결되었습니다. 발급된 이메일/비밀번호 또는 Discord OAuth로 접속하세요.'
              : '현재 .env.local 에 Supabase 키가 미설정되어 로컬 시연 모드로 실행 중입니다. 우측 역할 카드로 모든 7개 역할을 즉시 검증할 수 있습니다.'}
          </p>

          {message && (
            <div className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {message}
            </div>
          )}

          <form onSubmit={handleSupabaseLogin} className="space-y-3">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-[#314038]">
                이메일
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="officer@army.mil.example"
                className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
              />
            </div>
            <div>
              <label htmlFor="login-pw" className="block text-xs font-semibold text-[#314038]">
                비밀번호
              </label>
              <input
                id="login-pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !supabaseReady}
              className="w-full rounded-md bg-[#1c3127] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14241c] disabled:opacity-40"
            >
              이메일로 로그인
            </button>
          </form>

          <button
            type="button"
            disabled={!supabaseReady}
            onClick={handleDiscordOAuth}
            className="w-full rounded-md border border-[#cfd7ce] bg-[#f8f9f7] px-4 py-2 text-xs font-semibold text-[#17201c] hover:bg-[#eef2ed] disabled:opacity-40"
          >
            Discord OAuth 계정으로 로그인 (Supabase 연동 시)
          </button>
        </section>

        {/* 데모 역할 전환 */}
        <section className="space-y-4 rounded-lg border border-[#dce1da] bg-white p-6 md:col-span-7">
          <div className="flex items-center justify-between border-b border-[#ebeee9] pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#8f6f32]" />
              <h2 className="text-sm font-bold text-[#17201c]">
                역할별 시연 계정 선택 (7개 권한 전체 검증)
              </h2>
            </div>
            {demoMode && (
              <span className="rounded bg-[#f7f2e7] px-2 py-0.5 text-[11px] font-semibold text-[#75561f]">
                서명된 HttpOnly 쿠키 세션
              </span>
            )}
          </div>

          {!demoMode ? (
            <p className="text-sm text-[#606e66]">
              운영 보안 모드(`NEXT_PUBLIC_DEMO_MODE=false`)에서는 시연 계정 전환이 비활성화됩니다.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {demoUsers.map((du) => {
                const isCurrent = currentUserId === du.id;
                return (
                  <button
                    key={du.id}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoSwitch(du.id)}
                    className={`rounded-md border p-3.5 text-left transition ${
                      isCurrent
                        ? 'border-[#1c3127] bg-[#f2f6f3]'
                        : 'border-[#e3e7e0] bg-white hover:border-[#9eb0a5] hover:bg-[#fafbf9]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <RoleBadge role={du.role} />
                      <span className="text-[11px] font-medium text-[#606e66]">
                        {du.unitName}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-bold text-[#17201c]">
                      {du.displayName}
                    </p>
                    <p className="mt-1 text-[11px] leading-snug text-[#54625a]">
                      {ROLE_DESCRIPTIONS[du.role]}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
