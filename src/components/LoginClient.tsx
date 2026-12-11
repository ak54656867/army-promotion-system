'use client';

import { useState } from 'react';
import { Shield, MessageCircle } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface LoginClientProps {
  demoMode: boolean;
  supabaseReady: boolean;
  demoUsers: import('@/types/domain').UserProfile[];
  currentUserId: string | null;
  initialError?: string;
}

export function LoginClient({ supabaseReady, initialError = '' }: LoginClientProps) {
  const [loading, setLoading] = useState(false);
  const errorMessages: Record<string, string> = {
    oauth_code_missing: 'Discord 인증 코드가 전달되지 않았습니다. 다시 로그인해 주세요.',
    supabase_not_configured: 'Supabase 연결 설정이 필요합니다.',
    oauth_exchange_failed: 'Discord 인증 토큰 교환에 실패했습니다. Supabase Provider와 Redirect URL을 확인하세요.',
    oauth_user_missing: '인증된 Discord 계정을 확인할 수 없습니다.',
    server_configuration_missing: '서버의 Supabase Service Role Key가 설정되지 않았습니다.',
    discord_identity_missing: 'Discord 고유 ID를 확인할 수 없습니다. 관리자에게 문의하세요.',
    discord_already_linked: '이미 다른 시스템 계정에 연결된 Discord 계정입니다.',
    profile_provision_failed: '계정 프로필 생성에 실패했습니다. 관리자에게 문의하세요.',
  };
  const [message, setMessage] = useState(errorMessages[initialError] ?? '');

  async function handleDiscordLogin() {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setMessage('로그인 서버 설정이 완료되지 않았습니다. 관리자에게 Supabase URL과 Anon Key 설정을 요청하세요.');
      return;
    }
    setLoading(true);
    setMessage('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        scopes: 'identify email',
      },
    });
    if (error) {
      setLoading(false);
      setMessage(`Discord 인증을 시작하지 못했습니다: ${error.message}`);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-lg items-center py-8">
      <section className="w-full overflow-hidden rounded-xl border border-[#dce1da] bg-white shadow-sm">
        <div className="bg-[#1c3127] p-7 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded border border-[#8f6f32] bg-[#253e32] text-[#e7cf98]"><Shield className="h-6 w-6" /></div>
            <div><p className="text-[11px] tracking-widest text-[#b7c6bd]">ROKA PERSONNEL COMMAND</p><h1 className="mt-1 text-lg font-bold">육군인사참모부 인증 포털</h1></div>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-[#d5dfd8]">등록된 Discord 계정으로 인증한 뒤 진급 심의 및 구술 면접 시스템에 접속할 수 있습니다.</p>
        </div>
        <div className="space-y-5 p-7">
          <div className="rounded-md border border-[#e4e9e3] bg-[#f8faf7] p-4">
            <p className="text-sm font-semibold text-[#24352b]">Discord 계정 인증</p>
            <p className="mt-1 text-xs leading-relaxed text-[#647168]">Discord 인증 정보는 계정 식별 및 권한 연결에 사용됩니다. 승인되지 않은 계정은 내부 시스템에 접근할 수 없습니다.</p>
          </div>
          {message && <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{message}</p>}
          <button type="button" onClick={handleDiscordLogin} disabled={loading || !supabaseReady} className="flex w-full items-center justify-center gap-2 rounded-md bg-[#5865F2] px-4 py-3.5 text-sm font-bold text-white transition hover:bg-[#4752c4] disabled:cursor-not-allowed disabled:opacity-50">
            <MessageCircle className="h-5 w-5" />{loading ? 'Discord로 이동 중...' : 'Discord로 로그인'}
          </button>
          {!supabaseReady && <p className="text-xs leading-relaxed text-rose-700">Supabase 환경변수가 아직 연결되지 않았습니다. NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY를 설정해야 합니다.</p>}
          <div className="border-t border-[#edf0eb] pt-4 text-center text-[11px] leading-relaxed text-[#879189]">접속 권한은 담당 부서의 확인 및 승인 후 부여됩니다.<br />본 시스템은 Discord OAuth 인증을 사용합니다.</div>
        </div>
      </section>
    </div>
  );
}
