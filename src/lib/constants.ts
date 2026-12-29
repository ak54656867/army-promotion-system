import type { PromotionStatus, UserRole } from '@/types/domain';

export const CURRENT_PROMOTION_CYCLE = '2026년 하반기 정기 진급심의';

export const STAGE1_PASS_CUTOFF = 35;
export const STAGE1_MAX_SCORE = 50;
export const STAGE2_MAX_SCORE = 50;
export const STAGE2_PASS_CUTOFF = 30;
export const TOTAL_PASS_CUTOFF = 70;

export const ROLE_LABELS: Record<UserRole, string> = {
  liaison: '육군연락망',
  applicant: '진급신청자',
  commander: '부대장',
  chief_of_staff: '참모장',
  personnel_review_officer: '인사심의담당관',
  personnel_review_chief: '인사심의처장',
  reviewer: '인사심의담당관',
  director: '인사심의처장',
  department_head: '인사참모부장',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  liaison: '진급 대상자 화이트리스트 등록 및 1차 제출 권한 부여',
  applicant: '1차 진급 신청서 작성·제출 및 2차 웹 AI 구술 면접 응시',
  commander: '소속 부대원 지휘관 종합 의견(10점) 평가 및 제출',
  chief_of_staff: '소속 부대원 지휘관 종합 의견(10점) 검토·대리 평가',
  personnel_review_officer: '1차 서류 심의 및 2차 구술 면접 평가·점수 확정',
  personnel_review_chief: '심의 결과 검토, 최종 진급 인가 승인·반려 및 인사보고',
  reviewer: '인사심의담당관과 동일한 심의 권한(기존 계정 호환)',
  director: '인사심의처장과 동일한 최종 심의 권한(기존 계정 호환)',
  department_head: '전체 시스템 최고 관리자, 계정·권한 관리 및 최종 인가 감독',
};

export const STATUS_LABELS: Record<PromotionStatus, string> = {
  WHITELISTED: '1차 제출 대기 (권한 열림)',
  STAGE1_SUBMITTED: '1차 서류 접수 완료',
  STAGE1_REVIEWING: '1차 심의 진행 중',
  STAGE1_FAILED: '1차 불합격 권고 인가 완료 (35점 미만)',
  STAGE2_INTERVIEW_PENDING: '2차 구술 면접 대기',
  STAGE2_INTERVIEW_IN_PROGRESS: '2차 AI 면접 진행 중',
  STAGE2_REVIEW_PENDING: '2차 면접 채점 대기',
  STAGE2_FAILED: '2차 면접 미통과 (30점 미만)',
  FINAL_APPROVAL_PENDING: '최종 인가 대기',
  APPROVED: '최종 인가 승인',
  REJECTED: '최종 반려',
};

export const ARMY_RANKS = [
  '하사',
  '중사',
  '상사',
  '원사',
  '준위',
  '소위',
  '중위',
  '대위',
  '소령',
  '중령',
  '대령',
  '준장',
  '소장',
  '중장',
] as const;

export const ARMY_UNITS = [
  '육군인사참모부',
  '군사경찰실',
  '육군외무부',
  '육군법무실',
  '육군비서실',
  '제1기갑여단',
  '제3보병사단',
  '제2보병사단',
  '제707특수임무단',
  '제13특수임무여단',
] as const;

export const STAGE1_RUBRIC = [
  {
    key: 'discipline',
    label: '징계 기록',
    max: 5,
    owner: '심의관',
    criteria: '5 무징계·품행 및 군기 위반 없음 / 4 과거 징계 후 뚜렷한 개선 / 3 최근 징계 또는 경미한 주의·경고 / 2 동일 문제 재발·반복 지적 / 중대·반복 징계 및 부실 소명은 심의 보류·제외 검토',
  },
  {
    key: 'reason',
    label: '진급 신청 사유',
    max: 10,
    owner: '심의관',
    criteria: '10 주도적 역할·개선 사례·자정 노력 및 상위 계급 역량 입증 / 8 구체적 직무 사례와 기여, 일부 근거 부족 / 6 경력은 있으나 성과·비전 근거 부족 / 4 직책·활동 단순 나열 / 2 추상적·의례적 표현 위주',
  },
  {
    key: 'dutyHistory',
    label: '직무 수행 이력',
    max: 10,
    owner: '심의관',
    criteria: '10 유관 공동체 핵심 지휘·참모 경력 다수 및 직책 연계 / 8 관련 직무와 지휘·행정 역량 확인 / 6 관련 활동은 있으나 기간·연관성 부족 / 4 소속·활동 나열 / 2 경력 전무·허위·과장·무관 활동',
  },
  {
    key: 'achievements',
    label: '전입 후 업무 성과',
    max: 15,
    owner: '심의관',
    criteria: '15 수치·증빙으로 본인 기여와 실질 변화 명확 / 12 구체적 성과와 상당한 기여, 일부 자료 부족 / 9 기여는 확인되나 수치·전후 변화 부족 / 6 단순 업무 나열 / 3 구체적 성과·변화 거의 없음',
  },
  {
    key: 'commanderOpinion',
    label: '지휘관 종합 의견',
    max: 10,
    owner: '심의관 (AI 참고 후 확정)',
    criteria: '10 실적·통솔·인원관리·책임감·품행 및 직책 적합성의 구체적 근거 / 8 주요 실적·추천 근거 명확 / 6 경력·성과·품행 평가는 있으나 직책 연계 부족 / 4 추상적 호평 / 2 형식적 추천·근거 거의 없음',
  },
] as const;

export function canManageWhitelist(role: UserRole): boolean {
  return role === 'liaison' || role === 'department_head';
}

export function canWriteCommanderOpinion(role: UserRole): boolean {
  return role === 'commander' || role === 'chief_of_staff';
}

export function canReviewStage1Or2(role: UserRole): boolean {
  return role === 'personnel_review_officer' || role === 'personnel_review_chief' || role === 'reviewer' || role === 'director' || role === 'department_head';
}

export function canMakeFinalDecision(role: UserRole): boolean {
  return role === 'personnel_review_chief' || role === 'director' || role === 'department_head';
}

export function canViewAuditLogs(role: UserRole): boolean {
  return (
    role === 'personnel_review_officer' ||
    role === 'personnel_review_chief' ||
    role === 'reviewer' ||
    role === 'director' ||
    role === 'department_head'
  );
}
