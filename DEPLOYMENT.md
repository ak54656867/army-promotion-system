# GitHub · Supabase · Vercel 무료 호스팅 배포 가이드

이 문서는 **육군인사참모부 진급 심의 및 웹 AI 구술 면접 통합 시스템**을 Supabase(무료 티어) + GitHub + Vercel(Hobby 무료 티어)에 안전하게 배포하는 표준 절차를 정리합니다.

---

## 1. Supabase 프로젝트 및 DB 스키마 구성

1. [Supabase](https://supabase.com)에서 새 프로젝트 생성 (리전: `Northeast Asia (Seoul)` 권장).
2. 좌측 메뉴 **SQL Editor → New Query**에서 [`supabase/schema.sql`](./supabase/schema.sql) 전체를 실행합니다.
3. 이어서 아래 SQL을 순서대로 실행합니다.
   - [`supabase/onboarding.sql`](./supabase/onboarding.sql): Discord 최초 가입 신청 및 승인 대기 테이블 생성
   - [`supabase/20261211_add_current_roles.sql`](./supabase/20261211_add_current_roles.sql): 현재 역할 ENUM 추가 (기존 DB에만 필요)
   - [`supabase/20261211_lock_direct_writes.sql`](./supabase/20261211_lock_direct_writes.sql): 브라우저에서 프로필·화이트리스트·점수·면접·감사로그를 직접 변경하는 권한 차단 (기존 DB에 반드시 실행)
   - [`supabase/20261211_add_stage2_reviewer_scores.sql`](./supabase/20261211_add_stage2_reviewer_scores.sql): 심의관별 2차 독립 채점 및 평균 합산 테이블 생성
   - 새 프로젝트라면 `schema.sql` 실행 후 `onboarding.sql`을 실행하고, 날짜별 SQL은 이미 반영된 상태인지 확인합니다. 중복 실행 가능한 항목은 `if not exists` / `drop policy if exists`로 작성되어 있습니다.
   - `profiles`, `promotion_whitelists`, `promotion_applications`, `interview_sessions`, `interview_messages`, `audit_logs` 테이블 및 ENUM, 자동 합계 생성 컬럼(`stage1_total`), `updated_at` 트리거, 역할/소속부대 기반 **RLS 정책**이 일괄 생성됩니다.
4. **Authentication → Providers → Discord**에서 Discord OAuth를 활성화하고 Discord Developer Portal의 Client ID / Client Secret을 등록합니다.
   - Discord Developer Portal의 OAuth2 Redirect URL에는 `https://<SUPABASE_PROJECT_REF>.supabase.co/auth/v1/callback`을 등록합니다.
   - Supabase **Authentication → URL Configuration → Redirect URLs**에는 `https://<배포도메인>/auth/callback`과 `http://localhost:3000/auth/callback`을 추가합니다.
   - Site URL은 실제 배포 도메인으로 설정합니다.
5. **최초 관리자 부트스트랩(최초 1회)**: Discord 로그인 후 `/register`에서 가입 신청을 제출합니다. 아직 승인자가 없으므로 Supabase SQL Editor에서 아래 SQL을 실행해 본인 신청을 최초 관리자 프로필로 직접 등록합니다. `<본인 Discord ID>`는 실제 Discord 사용자 고유 ID로 바꿉니다.
   ```sql
   insert into public.profiles
     (id, email, display_name, role, unit_name, current_rank, roblox_nickname, discord_username, discord_id)
   select r.auth_user_id, u.email, r.display_name, 'department_head', '육군인사참모부',
          r.current_rank, r.roblox_nickname, r.discord_username, r.discord_id
   from public.account_requests r
   left join auth.users u on u.id = r.auth_user_id
   where r.discord_id = '<본인 Discord ID>' and r.status = 'pending'
   on conflict (id) do update
     set role = 'department_head', unit_name = '육군인사참모부';

   update public.account_requests
   set status = 'approved', reviewed_at = now(), reviewed_by_name = '최초 관리자 부트스트랩'
   where discord_id = '<본인 Discord ID>' and status = 'pending';
   ```
   최초 관리자 지정 후에는 시스템의 **계정 가입 신청 관리**에서 후속 신청을 승인하고 역할을 부여할 수 있습니다.
6. 운영 계정 생성 후 `public.profiles` 테이블에 역할(`liaison`, `applicant`, `commander`, `chief_of_staff`, `reviewer`, `director`, `department_head`)과 `unit_name`, `discord_id`를 지정합니다 ([`supabase/seed.sql`](./supabase/seed.sql) 참고).
7. **Project Settings → API**에서 아래 3개 값을 확인합니다:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public key` → `SUPABASE_ANON_KEY`
   - `service_role secret key` → `SUPABASE_SERVICE_ROLE_KEY` (**절대 클라이언트/Git에 커밋 금지**)

---

## 2. GitHub 저장소 업로드

```bash
git status
# .env.local 이 .gitignore 에 의해 제외되었는지 반드시 확인!
git add .
git commit -m "feat: 육군인사참모부 진급 심의 및 웹 AI 구술 면접 통합 시스템 구축"
git branch -M main
git remote add origin https://github.com/<OWNER>/<REPO>.git
git push -u origin main
```

---

## 3. Vercel 무료 호스팅 연결 및 환경변수 설정

1. [Vercel](https://vercel.com) 로그인 → **Add New → Project** → 방금 푸시한 GitHub 저장소 선택.
2. Framework Preset은 자동으로 **Next.js**로 감지됩니다.
3. **Environment Variables**에 아래 항목을 등록합니다 (Production / Preview 모두 권장):

| 변수명 | 공개 여부 | 설명 |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | 공개 | 배포된 Vercel 도메인 (예: `https://army-promotion.vercel.app`) — 디스코드 웹훅 링크용 |
| `NEXT_PUBLIC_DEMO_MODE` | 공개 | 실운영 시 반드시 `false` (시연 테스트 시에만 `true`) |
| `NEXT_PUBLIC_SUPABASE_URL` | 공개 | Supabase Project URL |
| `SUPABASE_ANON_KEY` | Config | Supabase Publishable/Anon Key (서버 인증) |
| `SUPABASE_SERVICE_ROLE_KEY` | **서버 비밀** | Supabase Service Role Key. 필수이며 브라우저 공개 금지 |
| `DISCORD_WEBHOOK_URL` | **서버 비밀** | 내부 심의 알림 채널 디스코드 웹훅 URL |
| `DISCORD_FINAL_APPROVAL_WEBHOOK_URL` | **서버 비밀(선택)** | 최종 인가 전용 채널 웹훅 URL |
| `AI_PROVIDER` | **서버 비밀** | `mock` (초기 1단계) 또는 `openai` |
| `AI_API_KEY` | **서버 비밀(선택)** | OpenAI 등 LLM API Key (`AI_PROVIDER=openai` 시 필요) |
| `AI_MODEL` | **서버 비밀(선택)** | 기본값 `gpt-4o-mini` |
| `APP_SESSION_SECRET` | **서버 비밀** | 32자 이상 랜덤 시크릿 (`openssl rand -hex 32`) |

4. **Deploy** 클릭 → 배포 완료 후 `NEXT_PUBLIC_APP_URL`을 실제 할당된 `https://<project>.vercel.app` 주소로 맞춘 뒤 1회 재배포합니다.

   **실제 AI 구술 면접/서류 가채점 사용:** Vercel에서 `AI_PROVIDER=openai`, `AI_API_KEY`(OpenAI API 키), `AI_MODEL=gpt-4o-mini`를 설정하고 재배포합니다. `AI_PROVIDER=mock`이면 로컬 규칙 기반 평가 초안이 사용됩니다. API 키는 절대 브라우저나 GitHub에 넣지 마세요.

---

## 4. Discord 로그인 운영 흐름
1. 사용자가 로그인 화면에서 **Discord로 로그인**을 선택합니다.
2. OAuth 콜백이 Discord 계정을 확인합니다.
3. 활성 화이트리스트에 Discord ID가 있으면 진급신청자 프로필을 자동 연결합니다.
4. 화이트리스트에 없으면 `/register`에서 로블록스 닉네임·계급·소속 부대를 제출합니다.
5. 육군연락망·처장·부장이 **계정 가입 신청 관리**에서 승인하면 프로필이 생성됩니다. 승인 전에는 내부 페이지/API 접근이 차단됩니다.
6. 승인된 진급신청자의 진급 신청 권한은 별도 화이트리스트 등록 상태에 따라 결정됩니다.

## 5. 배포 후 보안 체크리스트
- [ ] `.env.local` 파일이 Git 히스토리에 포함되지 않았는지 확인
- [ ] 실운영 배포 시 `NEXT_PUBLIC_DEMO_MODE=false` 설정 확인
- [ ] Supabase Discord Provider와 OAuth Redirect URL 설정 확인
- [ ] `supabase/onboarding.sql` 실행 확인
- [ ] 기존 DB는 `20261211_add_current_roles.sql`, `20261211_lock_direct_writes.sql`, `20261211_add_stage2_reviewer_scores.sql` 실행 확인
- [ ] Vercel Production에 `SUPABASE_SERVICE_ROLE_KEY`가 설정되어 있는지 확인 (누락 시 운영 API가 동작하지 않음)
- [ ] Discord 내부 알림 웹훅과 최종 인가 웹훅을 실제 테스트하고 HTTP 204 응답을 확인
- [ ] 최초 운영자 프로필의 역할을 안전한 경로로 직접 지정했는지 확인
- [ ] Supabase Dashboard에서 모든 테이블에 `RLS Enabled` 상태인지 확인
- [ ] 브라우저 개발자도구 Network/Sources에서 `DISCORD_WEBHOOK_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AI_API_KEY` 문자열이 검색되지 않는지 확인
