import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import type { UserProfile } from '@/types/domain';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';

export const DEMO_SESSION_COOKIE = 'army_promo_demo_uid';

export const DEMO_USERS: UserProfile[] = [
  {
    id: 'demo-liaison-01',
    email: 'liaison@army-hq.mil.example',
    displayName: '김연락 소령',
    role: 'liaison',
    unitName: '육군연락망',
    currentRank: '소령',
    robloxNickname: 'ROKA_Liaison01',
    discordUsername: 'roka_liaison',
    discordId: '900100000000000001',
  },
  {
    id: 'demo-applicant-01',
    email: 'maj.park@army-hq.mil.example',
    displayName: '박태호 소령',
    role: 'applicant',
    unitName: '제1보병사단',
    currentRank: '소령',
    robloxNickname: 'ROKA_ParkTH',
    discordUsername: 'park_th_maj',
    discordId: '112233445566778899',
  },
  {
    id: 'demo-applicant-02',
    email: 'capt.han@army-hq.mil.example',
    displayName: '한지훈 대위',
    role: 'applicant',
    unitName: '제1보병사단',
    currentRank: '대위',
    robloxNickname: 'ROKA_HanJH',
    discordUsername: 'han_jh_capt',
    discordId: '223344556677889900',
  },
  {
    id: 'demo-commander-01',
    email: 'cmd.1div@army-hq.mil.example',
    displayName: '이진우 소장',
    role: 'commander',
    unitName: '제1보병사단',
    currentRank: '소장',
    robloxNickname: 'ROKA_1DivCmd',
    discordUsername: 'cmd_1st_div',
    discordId: '900100000000000003',
  },
  {
    id: 'demo-cos-01',
    email: 'cos.1div@army-hq.mil.example',
    displayName: '정민수 대령',
    role: 'chief_of_staff',
    unitName: '제1보병사단',
    currentRank: '대령',
    robloxNickname: 'ROKA_1DivCoS',
    discordUsername: 'cos_1st_div',
    discordId: '900100000000000004',
  },
  {
    id: 'demo-reviewer-01',
    email: 'reviewer@army-hq.mil.example',
    displayName: '최현석 대령',
    role: 'reviewer',
    unitName: '육군인사참모부',
    currentRank: '대령',
    robloxNickname: 'ROKA_Reviewer01',
    discordUsername: 'board_reviewer_01',
    discordId: '900100000000000005',
  },
  {
    id: 'demo-director-01',
    email: 'director@army-hq.mil.example',
    displayName: '강도현 준장',
    role: 'director',
    unitName: '육군인사참모부',
    currentRank: '준장',
    robloxNickname: 'ROKA_Director',
    discordUsername: 'hr_director',
    discordId: '900100000000000006',
  },
  {
    id: 'demo-dept-head-01',
    email: 'head@army-hq.mil.example',
    displayName: '서영준 소장',
    role: 'department_head',
    unitName: '육군인사참모부',
    currentRank: '소장',
    robloxNickname: 'ROKA_PersonnelHead',
    discordUsername: 'hr_dept_head',
    discordId: '900100000000000007',
  },
];

export function isDemoModeEnabled(): boolean {
  // Demo role switching must never be available in a production deployment.
  return process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
}

function getSigningSecret(): string {
  return process.env.APP_SESSION_SECRET || 'local-dev-ephemeral-signing-key-change-in-prod';
}

export function signDemoUserId(userId: string): string {
  const sig = createHmac('sha256', getSigningSecret()).update(userId).digest('hex');
  return `${userId}.${sig}`;
}

export function verifyDemoUserCookie(rawValue: string | undefined): string | null {
  if (!rawValue || !rawValue.includes('.')) return null;
  const [userId, providedSig] = rawValue.split('.');
  if (!userId || !providedSig) return null;

  const expectedSig = createHmac('sha256', getSigningSecret()).update(userId).digest('hex');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }
  return userId;
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      // Verify the access token from its signed claims instead of making a
      // separate Auth HTTP request on every page render and API request.
      // Supabase verifies asymmetric JWTs locally using its cached JWKS.
      const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
      const userId =
        !claimsError && typeof claimsData?.claims?.sub === 'string'
          ? claimsData.claims.sub
          : null;
      const tokenEmail =
        !claimsError && typeof claimsData?.claims?.email === 'string'
          ? claimsData.claims.email
          : '';

      if (userId) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('id, email, display_name, role, unit_name, current_rank, roblox_nickname, discord_username, discord_id, promotion_access_enabled, account_access_enabled')
          .eq('id', userId)
          .maybeSingle();

        if (profile && profile.account_access_enabled !== false) {
          return {
            id: profile.id,
            email: profile.email ?? tokenEmail,
            displayName: profile.display_name,
            role: profile.role,
            unitName: profile.unit_name,
            currentRank: profile.current_rank,
            robloxNickname: profile.roblox_nickname ?? undefined,
            discordUsername: profile.discord_username ?? undefined,
            discordId: profile.discord_id ?? undefined,
            promotionAccessEnabled: profile.promotion_access_enabled !== false,
          };
        }
      }
    }
  }

  if (isDemoModeEnabled()) {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
    const verifiedUserId = verifyDemoUserCookie(rawCookie);
    const matched = DEMO_USERS.find((u) => u.id === verifiedUserId);
    // An absent or invalid demo-session cookie must remain unauthenticated.
    return matched ?? null;
  }

  return null;
}
