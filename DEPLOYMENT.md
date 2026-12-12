# 운영 및 롤백 안내

현재 운영 주소는 기존 Vercel 서비스입니다. Cloudflare 테스트와 기능 검증이 모두 끝나고 전환 승인 전까지 기존 Vercel 프로젝트, 주소, Supabase 프로젝트와 데이터를 유지합니다.

## 기존 Vercel 환경변수

기존 운영 환경을 복구하거나 비교할 때 Vercel 프로젝트의 기존 값을 그대로 사용합니다. 값을 재생성하거나 이름을 바꾸지 마세요.

| 변수 | 종류 |
|---|---|
| `NEXT_PUBLIC_APP_URL` | 공개 URL |
| `NEXT_PUBLIC_DEMO_MODE` | 공개 값 (`false`) |
| `NEXT_PUBLIC_SUPABASE_URL` | 공개 URL |
| `SUPABASE_ANON_KEY` | 서버 비밀값 |
| `SUPABASE_SERVICE_ROLE_KEY` | 서버 비밀값 |
| `APP_SESSION_SECRET` | 서버 비밀값 |
| `AI_API_KEY` | 서버 비밀값 |
| `AI_STAGE1_MODEL` | 서버 설정값 |
| `AI_INTERVIEW_MODEL` | 서버 설정값 |
| `DISCORD_WEBHOOK_URL` | 서버 비밀값 |
| `DISCORD_FINAL_APPROVAL_WEBHOOK_URL` | 선택적 서버 비밀값 |

Discord OAuth Client ID와 Client Secret은 앱 환경변수가 아닙니다. 기존 Supabase 프로젝트의 **Authentication → Providers → Discord** 설정을 유지합니다. Supabase Redirect URLs에는 기존 Vercel 콜백을 남겨 두며, 테스트·이전 기간에 새 주소가 필요하면 추가만 합니다.

## Cloudflare 이전

Cloudflare Workers 빌드, 런타임 시크릿, 자동 배포, 검증 목록은 [Cloudflare 이전 안내](./CLOUDFLARE-MIGRATION.md)를 따릅니다. 데이터베이스 스키마 생성·초기화·시드 입력은 호스팅 이전 절차에 포함되지 않습니다.

## 전환 및 롤백

검증과 운영 전환 승인 전에는 Vercel 프로젝트나 기존 도메인 연결을 삭제하지 마세요. 전환 후 문제가 생기면 DNS/도메인을 기존 Vercel 설정으로 되돌리고, Supabase 데이터는 기존 프로젝트에서 계속 사용합니다. 전환 과정에서 DB를 복원하거나 초기화하지 않습니다.
