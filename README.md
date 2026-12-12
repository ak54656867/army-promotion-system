# ROKA PERSONNEL COMMAND

대한민국 육군 인사 및 진급 심의를 위한 웹 시스템입니다. Next.js App Router, TypeScript, Tailwind CSS, Supabase를 사용합니다.

## 주요 기능
- **화이트리스트 기반 권한 통제 (`육군연락망`)**: 대상자 등록 시 해당 로블록스/디스코드 계정에만 1차 신청서 제출 권한 개방
- **1차 서류 접수 및 평가 (50점 만점, 35점 이상 2차 진출)**:
  - 징계 기록(5) + 진급 신청 사유(10) + 직무 수행 이력(10) + 전입 후 업무 성과(15) + 지휘관 종합 의견(10)
  - 부대장·참모장은 본인 소속 부대원 건만 열람·작성 가능 (API + Supabase RLS 이중 통제)
  - 모듈화 AI 가채점 초안 생성(`src/lib/ai/stage1-evaluator.ts`) 후 심의관 컨펌
- **2차 웹 AI 구술 면접 (`/interview/[id]`)**:
  - 매뉴얼 기반 문항 + 꼬리질문, 문항별 제한 시간 타이머 및 자동 제출
  - 붙여넣기(`Ctrl+V`) 차단, 탭/창 이탈(`visibilitychange`/`blur`) 실시간 서버 로깅
  - 대화 로그·무결성 리포트·AI 채점 초안 검토 후 심의관 최종 점수 확정
- **최종 인가 및 육본 인사보고 출력 (`/reports`)**:
  - 처장·부장 최종 인가 승인/반려, 인가번호 발급, 공식 보고서 복사·다운로드·인쇄
- **보안 설계**:
  - 서버 전용 API Route 디스코드 웹훅(Embed) 발송 (민감 본문 미노출)
  - 불변 감사 로그(`audit_logs`: 행위자·대상·변경 전/후 JSON·시각)

## 로컬 실행
```bash
cp .env.example .env.local
npm install
npm run dev
```
- Supabase 키 미설정 시 자동으로 **로컬 시연 저장소(데모 모드)** 로 실행되어 7개 역할(`육군연락망`, `진급신청자`, `부대장`, `참모장`, `심의관`, `처장`, `부장`) 전체 흐름을 즉시 테스트할 수 있습니다.
- Cloudflare Workers 이전 및 배포 안내는 [CLOUDFLARE-MIGRATION.md](./CLOUDFLARE-MIGRATION.md)를 참고하세요. 기존 Vercel 운영 절차와 롤백 안내는 [DEPLOYMENT.md](./DEPLOYMENT.md)에 보관되어 있습니다.
