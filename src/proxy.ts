import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  // workers.dev does not automatically redirect every plaintext HTTP request.
  // Enforce HTTPS before rendering pages or processing API routes.
  if (request.nextUrl.protocol === 'http:') {
    const secureUrl = new URL(
      request.nextUrl.pathname + request.nextUrl.search,
      'https://roka-personnel-command.kimroka.workers.dev',
    );
    return NextResponse.redirect(secureUrl, 308);
  }

  // Reject cross-site and sibling-origin state-changing requests before they
  // reach privileged API handlers. SameSite cookies are defense-in-depth,
  // not a substitute for checking Fetch Metadata and Origin.
  const isApiMutation =
    request.nextUrl.pathname.startsWith('/api/') &&
    !['GET', 'HEAD', 'OPTIONS'].includes(request.method);

  if (isApiMutation) {
    const origin = request.headers.get('origin');
    const fetchSite = request.headers.get('sec-fetch-site');

    const trustedOrigin = process.env.NODE_ENV === 'production'
      ? new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://roka-personnel-command.kimroka.workers.dev').origin
      : request.nextUrl.origin;
    const hasTrustedOrigin = origin === trustedOrigin;
    const hasSameOriginFetchMetadata = fetchSite === 'same-origin';
    const hasSameSiteFetchMetadata = fetchSite === 'same-site';

    // Origin is the authoritative browser provenance signal when present.
    // A request with the exact configured Origin is safe even when a browser
    // reports "same-site" (for example, behind a same-site deployment
    // frontend). Never accept a sibling origin based on Fetch Metadata alone.
    // If Origin is omitted, require the stronger "same-origin" metadata.
    const hasTrustedProvenance = origin !== null
      ? hasTrustedOrigin &&
        (fetchSite === null || hasSameOriginFetchMetadata || hasSameSiteFetchMetadata)
      : hasSameOriginFetchMetadata;

    if (!hasTrustedProvenance) {
      return NextResponse.json(
        { error: '외부 사이트에서 시작된 요청은 허용되지 않습니다.' },
        { status: 403 }
      );
    }
  }

  // Web Crypto keeps this Next.js 16 proxy free from Node-only APIs.
  const nonce = btoa(crypto.randomUUID());
  const isProduction = process.env.NODE_ENV === 'production';

  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(isProduction ? [] : ["'unsafe-eval'"]),
  ];

  const connectSources = [
    "'self'",
    'https://*.supabase.co',
    'wss://*.supabase.co',
    ...(isProduction ? [] : ['http://localhost:*', 'ws://localhost:*']),
  ];

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSources.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://cdn.discordapp.com https://*.supabase.co",
    "font-src 'self' data:",
    `connect-src ${connectSources.join(' ')}`,
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    ...(isProduction ? ['upgrade-insecure-requests'] : []),
  ];

  const contentSecurityPolicy = directives.join('; ');
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', contentSecurityPolicy);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  response.headers.set('Content-Security-Policy', contentSecurityPolicy);
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  response.headers.set('X-Permitted-Cross-Domain-Policies', 'none');
  response.headers.set('X-DNS-Prefetch-Control', 'off');
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  response.headers.set('Origin-Agent-Cluster', '?1');

  if (isProduction && request.nextUrl.protocol === 'https:') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|favicon.ico).*)',
    },
  ],
};
