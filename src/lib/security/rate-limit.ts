import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';

type RateLimiterBinding = {
  limit(input: { key: string; delta?: number }): Promise<{ success: boolean }>;
};

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; reason: 'limited' | 'unavailable' };

/**
 * Cloudflare's approximate per-location rate limiter.
 * Fail closed in production if the binding is missing or unavailable.
 */
export async function consumeRateLimit(
  bindingName: 'AUTH_RATE_LIMITER' | 'AI_RATE_LIMITER',
  key: string,
  delta = 1,
): Promise<RateLimitResult> {
  try {
    const { env } = getCloudflareContext();
    const binding = (env as unknown as Record<string, RateLimiterBinding | undefined>)[bindingName];
    if (!binding) {
      if (process.env.NODE_ENV !== 'production') return { allowed: true };
      console.error('[SECURITY] Required Cloudflare rate-limit binding is missing:', bindingName);
      return { allowed: false, reason: 'unavailable' };
    }

    const result = await binding.limit({ key, delta });
    return result.success ? { allowed: true } : { allowed: false, reason: 'limited' };
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') return { allowed: true };
    console.error('[SECURITY] Cloudflare rate-limit check failed:', bindingName, error);
    return { allowed: false, reason: 'unavailable' };
  }
}
