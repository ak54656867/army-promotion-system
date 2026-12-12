# Cloudflare Workers 이전 안내

## 현재 상태

이 프로젝트는 Next.js 16.5.1 App Router 앱입니다. 인증된 동적 페이지, Route Handlers, Discord OAuth 콜백, Supabase 서버/관리자 호출, AI 평가, Discord Webhook을 유지하기 위해 정적 Pages로 바꾸지 않고 Workers + OpenNext 어댑터를 사용합니다. Cloudflare 이전 설정은 `roka-personnel-command-test`라는 별도 Worker를 가리키며, Vercel 프로젝트·도메인과 Supabase 데이터베이스를 변경하지 않습니다.

OpenNext는 Next.js 16을 지원하지만, 이 앱의 Next 16 `src/proxy.ts`는 Cloudflare OpenNext에서 실험적 지원 영역입니다. Node 전용 `crypto`/`Buffer` 사용은 Web Crypto로 바꿨습니다. 실제 Workers 미리보기에서 CSP nonce, CSRF 거부, 콜백 쿠키, 권한별 SSR을 검증하기 전에는 이전이 완료된 것으로 간주하지 마세요.

## 로컬 명령

```bash
npm ci
npm run build
npm run preview
```

`preview`는 OpenNext로 빌드하고 Wrangler Workers 런타임에서 실행합니다. `deploy`는 Cloudflare에 실제 배포하므로 검토된 테스트 환경을 준비한 뒤에만 실행하세요. 빌드 결과 `.open-next/`는 Git에 올리지 않습니다.

## Cloudflare에 등록할 변수

Cloudflare 대시보드에서 **Workers & Pages → roka-personnel-command-test → Settings → Variables and Secrets**에 설정합니다. 이 앱의 OpenNext 빌드는 Supabase/AI 비밀값을 호출하지 않으므로, 비밀은 Worker 런타임에만 Secret으로 등록합니다. 빌드 단계에는 아래 공개 `NEXT_PUBLIC_*` 변수만 필요합니다.

일반 변수(Cloudflare type: Text):

| 이름 | 값/용도 |
|---|---|
| `NEXT_PUBLIC_APP_URL` | 테스트 시 `https://roka-personnel-command-test.<account-subdomain>.workers.dev`; 최종 도메인 전환 때만 실제 앱 주소로 변경 |
| `NEXT_PUBLIC_DEMO_MODE` | 운영 및 테스트 모두 `false` |
| `NEXT_PUBLIC_SUPABASE_URL` | 기존 Supabase Project URL 그대로 |
| `AI_STAGE1_MODEL` | 현재 가채점 코드가 읽는 모델명; 기존에 사용하던 값이 있으면 그대로 |
| `AI_INTERVIEW_MODEL` | 현재 면접 코드가 읽는 모델명; 기존에 사용하던 값이 있으면 그대로 |

Secret 값(Cloudflare type: Secret):

| 이름 | 값/용도 |
|---|---|
| `SUPABASE_ANON_KEY` | 기존 Supabase anon key; 서버 인증용 |
| `SUPABASE_SERVICE_ROLE_KEY` | 기존 service_role key; 관리자 서버 API 전용 |
| `APP_SESSION_SECRET` | 기존 32자 이상 세션 서명 키. 바꾸면 기존 데모 서명 쿠키가 무효화됩니다 |
| `AI_API_KEY` | 기존 AI 공급자 API 키 |
| `DISCORD_WEBHOOK_URL` | 기존 내부 알림 Webhook URL |
| `DISCORD_FINAL_APPROVAL_WEBHOOK_URL` | 최종 승인 채널을 사용하는 경우 등록 |

1차 평가기는 `AI_STAGE1_MODEL`, 면접기는 `AI_INTERVIEW_MODEL`을 읽으며 둘 다 서버 전용 `AI_API_KEY`를 사용합니다. `SUPABASE_ANON_KEY`는 서버에서 사용합니다. `src/lib/supabase/client.ts`의 브라우저 클라이언트는 현재 호출되지 않습니다.

Discord OAuth Client ID/Secret은 이 앱의 환경변수가 아닙니다. 기존 값을 Supabase **Authentication → Providers → Discord**에 그대로 둡니다. Discord Developer Portal의 OAuth Redirect URL은 기존과 같이 `https://<supabase-project-ref>.supabase.co/auth/v1/callback`이고, Supabase **Authentication → URL Configuration → Redirect URLs**에는 테스트 Worker의 `https://roka-personnel-command-test.<account-subdomain>.workers.dev/auth/callback`을 추가합니다. 기존 Vercel 주소도 검증 및 롤백 기간 동안 삭제하지 않습니다. 테스트 완료 후 실제 도메인 콜백도 추가합니다.

`.dev.vars` 또는 `.env.local`에 실제 비밀을 담아도 Git에 커밋하면 안 됩니다. 이름만 있는 템플릿은 `.env.example`에 둡니다.

## GitHub 자동 배포 구성

1. Cloudflare Dashboard의 **Workers & Pages → roka-personnel-command-test → Builds**에서 GitHub 저장소를 연결한 기존 설정을 사용합니다.
2. 현재 테스트 Worker는 GitHub `codex/cloudflare-workers-migration` 브랜치에 연결되어 있습니다. Cloudflare Build command는 `npx opennextjs-cloudflare build`, Deploy command는 `npx wrangler deploy`로 둡니다. `npm run preview`는 로컬에서 서버를 계속 실행하므로 CI Build command에 사용하지 않습니다. `wrangler.jsonc`가 Worker 출력 경로를 정의합니다.
3. Workers Builds에는 빌드에 필요한 공개 변수 `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_DEMO_MODE`, `NEXT_PUBLIC_SUPABASE_URL`을 등록합니다. Worker runtime Variables에는 같은 공개 변수와 `AI_STAGE1_MODEL`, `AI_INTERVIEW_MODEL`을 등록합니다. Worker runtime Secrets에는 `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_SESSION_SECRET`, `AI_API_KEY`, `DISCORD_WEBHOOK_URL`, 선택적 `DISCORD_FINAL_APPROVAL_WEBHOOK_URL`을 등록합니다. 앱 비밀값을 Workers Builds에 복제하지 않습니다.
4. 이 브랜치의 빌드/테스트가 성공하면 테스트 Worker에서만 검증합니다. `main` 브랜치 연결, 운영 도메인 변경, 운영 배포는 별도 승인 전까지 진행하지 않습니다. 기존 Vercel은 그대로 운영합니다.

## 테스트 체크리스트

- [ ] OpenNext 빌드 및 Workers 미리보기 부팅
- [ ] 로그인/로그아웃, Discord OAuth 왕복과 `/auth/callback` 쿠키 저장
- [ ] 기존 관리자 로그인, 가입 신청/승인, 역할과 부대별 페이지/API 접근 제어
- [ ] 기존 Supabase 레코드 조회/저장, 화이트리스트와 군번 발급
- [ ] 진급 신청 제출, 지휘관 추천 의견, 1차 AI 평가
- [ ] 심의관 점수 입력/저장, 면접 흐름과 결과 확정
- [ ] 제재/징계 기록 조회, 감사 로그, Discord Webhook 첨부 알림
- [ ] CSP nonce와 CSRF 차단, Cloudflare logs에 런타임 오류/CPU 제한 없음

데이터베이스 마이그레이션이나 초기화는 이전 과정에 포함하지 않습니다. 현재 Supabase Redirect URL에 등록된 테스트 Preview callback은 `https://d7382056-roka-personnel-command-test.netoneto4837.workers.dev/auth/callback`입니다. 안정 Worker 주소에서 OAuth를 시험하려면 그 주소의 `/auth/callback`도 Redirect URLs에 추가해야 합니다. 최종 도메인은 테스트 통과와 전환 승인 이후 Worker의 **Settings → Domains & Routes → Add → Custom Domain**에서 연결하고, Supabase Redirect URLs와 `NEXT_PUBLIC_APP_URL`도 그 시점에 추가/변경합니다. Vercel 도메인을 제거하거나 DNS를 Worker로 바꾸는 작업은 이전 승인 이후에만 합니다.

## 제한 사항

Cloudflare Workers Free에는 일일 요청 및 CPU 한도가 있고, 외부 AI API 호출에는 별도 공급자 비용이 발생할 수 있습니다. Cloudflare Workers 대시보드에서 실제 Worker 압축 업로드 크기와 실행 제한을 확인하세요. OpenNext의 Next.js 16 Proxy 지원은 실험적이므로 특히 인증과 보안 동작을 실제 테스트 주소에서 확인해야 합니다.
