import 'server-only';
import { createClient } from '@supabase/supabase-js';

export function isSupabaseAdminConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(
    url &&
      serviceKey &&
      !url.includes('your-project-ref') &&
      !serviceKey.includes('your-supabase-service-role-key')
  );
}

/**
 * 서버 전용 Admin 클라이언트 (RLS 우회).
 * 반드시 API Route 내에서 사용자 역할/소속부대 검증을 완료한 뒤에만 호출합니다.
 */
export function createSupabaseAdminClient() {
  if (!isSupabaseAdminConfigured()) {
    return null;
  }

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
