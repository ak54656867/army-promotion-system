# GitHub · Supabase · Vercel 무료 호스팅 배포 가이드

이 문서는 **육군인사참모부 진급 심의 및 웹 AI 구술 면접 통합 시스템**을 Supabase(무료 티어) + GitHub + Vercel(Hobby 무료 티어)에 안전하게 배포하는 표준 절차를 정리합니다.

---

## 1. Supabase 프로젝트 및 DB 스키마 구성

1. [Supabase](https://supabase.com)에서 새 프로젝트 생성 (리전: `Northeast Asia (Seoul)` 권장).
2. 좌측 메뉴 **SQL Editor → New Query**에서 [`supabase/schema.sql`](./supabase/schema.sql) 전체를 실행합니다.
   - `profiles`, `promotion_whitelists`, `promotion_applications`, `interview_sessions`, `interview_messages`, `audit_logs` 테이블 및 ENUM, 자동 합계 생성 컬럼(`stage1_total`), `updated_at` 트리거, 역할/소속부대 기반 **RLS 정책**이 일괄 생성됩니다.
3. **Authentication → Providers**에서 이메일 로그인(또는 Discord OAuth)을 활성화합니다.
4. 운영 계정 생성 후 `public.profiles` 테이블에 역할(`liaison`, `applicant`, `commander`, `chief_of_staff`, `reviewer`, `director`, `department_head`)과 `unit_name`, `discord_id`를 지정합니다 ([`supabase/seed.sql`](./supabase/seed.sql) 참고).
5. **Project Settings → API**에서 아래 3개 값을 확인합니다:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public key` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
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
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 공개 | Supabase Anon Key |
| `SUPABASE_SERVICE_ROLE_KEY` | **서버 비밀** | Supabase Service Role Key |
| `DISCORD_WEBHOOK_URL` | **서버 비밀** | 내부 심의 알림 채널 디스코드 웹훅 URL |
| `DISCORD_FINAL_APPROVAL_WEBHOOK_URL` | **서버 비밀(선택)** | 최종 인가 전용 채널 웹훅 URL |
| `AI_PROVIDER` | **서버 비밀** | `mock` (초기 1단계) 또는 `openai` |
| `AI_API_KEY` | **서버 비밀(선택)** | OpenAI 등 LLM API Key (`AI_PROVIDER=openai` 시 필요) |
| `AI_MODEL` | **서버 비밀(선택)** | 기본값 `gpt-4o-mini` |
| `APP_SESSION_SECRET` | **서버 비밀** | 32자 이상 랜덤 시크릿 (`openssl rand -hex 32`) |

4. **Deploy** 클릭 → 배포 완료 후 `NEXT_PUBLIC_APP_URL`을 실제 할당된 `https://<project>.vercel.app` 주소로 맞춘 뒤 1회 재배포합니다.

---

## 4. 배포 후 보안 체크리스트
- [ ] `.env.local` 파일이 Git 히스토리에 포함되지 않았는지 확인
- [ ] 실운영 배포 시 `NEXT_PUBLIC_DEMO_MODE=false` 설정 확인
- [ ] Supabase Dashboard에서 모든 테이블에 `RLS Enabled` 상태인지 확인
- [ ] 브라우저 개발자도구 Network/Sources에서 `DISCORD_WEBHOOK_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AI_API_KEY` 문자열이 검색되지 않는지 확인
