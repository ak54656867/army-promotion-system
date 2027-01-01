'use client';

import { useEffect, useState } from 'react';
import { Bell, CalendarDays, Check, ShieldAlert, Sparkles, Wrench, X } from 'lucide-react';

// Release marker changes whenever the visible release notes change.
const CURRENT_UPDATE = '2027-01-01-discord-identity-hardening-v1';
const STORAGE_KEY = 'roka-personnel-command-seen-update';

const updates = [
  {
    date: '2027. 01. 01.',
    version: 'Discord OAuth 계정 식별 검증 강화',
    title: '사용자 수정 가능 메타데이터를 인증 식별값에서 제외',
    category: '보안 개선 · OAuth 인증',
    description: 'Discord 계정 ID를 인증할 때 사용자가 수정할 수 있는 Supabase user_metadata를 신뢰하지 않도록 변경하고, 계정·화이트리스트 조회 오류 시 인증 처리를 중단하도록 보완했습니다.',
    details: [
      'Discord ID는 Supabase에 저장된 Discord provider identity 데이터에서만 추출합니다.',
      'user_metadata의 provider_id·sub 값은 사용자가 수정할 수 있으므로 인증 및 화이트리스트 연결에 사용하지 않습니다.',
      '진급 심사 탈락으로 계정이 비활성화된 사용자는 로그인 루프 대신 재가입 신청 화면으로 이동하며, 계정 조회 실패 시 신청 처리를 중단합니다.',
      '기존 프로필·Discord 계정 연결·화이트리스트 조회가 실패하면 신규 계정 연결을 진행하지 않고 안전하게 로그인 오류로 종료합니다.',
      '기존 사용자·화이트리스트·진급 신청 데이터는 삭제하거나 변경하지 않습니다.',
    ],
    icon: ShieldAlert,
  },
  {
    date: '2027. 01. 01.',
    version: '증빙 링크 HTTPS 검증 강화',
    title: '증빙 링크의 비안전 프로토콜 실행 차단',
    category: '보안 개선 · 입력값 검증',
    description: '증빙 URL이 단순한 URL 형식 검사만 통과하면 저장될 수 있던 문제를 수정해 HTTPS 주소만 허용하고, 기존 저장 데이터도 화면에서 다시 검사합니다.',
    details: [
      '신규 신청서의 증빙 URL은 HTTPS 프로토콜만 허용하며 HTTP·javascript·data 등 비HTTPS 주소는 거부합니다.',
      'URL 길이를 2,048자로 제한하고 사용자명·비밀번호가 URL에 포함된 주소도 거부합니다.',
      '과거에 저장된 링크도 화면 출력 직전에 다시 검사해 안전하지 않은 주소는 클릭 가능한 링크로 만들지 않습니다.',
      '기존 신청서·증빙 데이터는 삭제하거나 일괄 변경하지 않습니다.',
    ],
    icon: ShieldAlert,
  },
  {
    date: '2027. 01. 01.',
    version: '면접 요청 제한 및 계정 권한 회수 안정화',
    title: '2차 면접 진행 차단과 결재 후처리 오류 수정',
    category: '중요 오류 수정 · 면접·권한 안정화',
    description: '면접 답변 API의 요청 제한 증가값이 실제 면접 진행량에 비해 과도했던 문제와, 진급 미통과 후 계정 권한 회수 실패가 이미 저장된 결재 결과까지 실패로 보이게 하던 문제를 보완했습니다.',
    details: [
      '면접 답변 요청의 제한 카운터 증가량을 요청 1회당 1로 조정해 정상적인 다문항 면접이 첫 응답 이후 차단되지 않도록 했습니다.',
      '심의관 복구 경로로 2차 면접을 종료한 경우에도 AI 미통과 상태이면 신청자 계정 권한 회수를 실행하도록 통일했습니다.',
      '면접 세션과 진급 신청서 양쪽의 최종 저장 상태 및 점수를 확인한 경우에만 종료 성공으로 응답해, 한쪽 저장만 완료된 상태를 성공으로 오인하지 않도록 했습니다.',
      '답변 저장 후 시간 만료 무결성 이벤트 저장이 실패해도 재시도 시 저장된 자동 제출 표시를 바탕으로 이벤트 기록을 복구합니다.',
      '1차·2차·최종 반려 결과가 데이터베이스에 저장된 뒤 후속 계정 권한 회수가 실패하더라도 결재 자체를 실패로 오인하지 않도록 분리해 반환합니다.',
      '후속 권한 회수가 완료되지 않은 경우 응답에 accountAccessRevocationPending 상태를 포함하고 심의 화면에 관리자 확인 경고를 표시하며 서버 로그에 기록합니다.',
      '기존 신청서·면접 답변·평가 점수·결재 기록 및 이전 업데이트 안내는 삭제하거나 변경하지 않습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2027. 01. 01.',
    version: 'PleumRouter API 키 입력 형식 보정',
    title: 'AI API 키 복사 형식 자동 정규화',
    category: '오류 수정 · AI 연결',
    description: 'PleumRouter API 키를 Cloudflare Secret에 등록할 때 Bearer 접두사나 따옴표가 함께 복사되어 인증이 실패할 수 있는 문제를 보정했습니다.',
    details: [
      '기존 AI_API_KEY Secret 값을 재발급하거나 변경하지 않고, 요청 직전에 앞뒤 공백·BOM·감싼 따옴표·Bearer 접두사를 정규화합니다.',
      'PleumRouter 추론 키 형식인 plm_인지 확인하고, plmk_ 프로비저닝 키가 잘못 연결된 경우 원인을 구분해 안내합니다.',
      'API 키 원문은 로그·화면·응답에 노출하지 않습니다.',
      '키 자체가 만료·폐기된 경우에는 코드에서 인증을 우회하지 않으며 공급자에서 키 상태 확인이 필요합니다.',
    ],
    icon: Wrench,
  },

  {
    date: '2027. 01. 01.',
    version: 'AI 오류 진단 및 점수 기준 일치화',
    title: 'AI 공급자 오류 구분·2차 합격 기준·1차 점수 정정 단위 수정',
    category: '중요 오류 수정 · AI 평가 안정화',
    description: 'AI 공급자 오류 안내가 실제 원인과 다르게 표시되거나, 2차 합격 기준 안내와 1차 점수 정정 단위가 운영 기준과 달랐던 문제를 수정했습니다.',
    details: [
      'PleumRouter의 401 키 인증 실패, 403 호출 권한·IP 제한, 402 크레딧·예산 한도, 400·422 요청 또는 모델 설정 오류를 구분해 안내합니다.',
      'PleumRouter가 반환하는 detail.error 및 retryable 정보를 읽어 오류 코드와 재시도 가능 여부를 더 정확히 판별합니다.',
      '2차 AI 통과 권고 표시를 현재 운영 기준인 30점으로 통일했습니다. 최종 인가 여부는 기존과 같이 처장·부장이 결정합니다.',
      '1차 점수 정정 입력과 서버 검증을 모두 1점 단위 정수로 통일했습니다.',
      '기존 신청서·면접 답변·평가 결과 및 이전 업데이트 안내는 변경하거나 삭제하지 않습니다.',
    ],
    icon: Wrench,
  },

  {
    date: '2027. 01. 01.',
    version: '1차 AI 평가 수동 재호출 기능',
    title: '1차 AI 채점 오류 발생 시 심의관 수동 재호출 지원',
    category: '신규 기능 · AI 평가 복구',
    description: '신청서 제출 후 1차 AI 평가가 자동으로 실행되지 않거나 오류로 중단된 경우, 인사심의 담당자가 심의 상세 화면에서 AI 평가를 다시 호출할 수 있습니다.',
    details: [
      '1차 접수 또는 심의 진행 상태이며 AI 평가 결과가 아직 저장되지 않은 신청서에만 수동 AI 평가 호출 버튼을 표시합니다.',
      '버튼을 누르면 기존 정식 AI 평가 API를 다시 호출해 5개 항목 점수, 평가 근거, 종합 의견을 생성하고 저장합니다.',
      '이미 평가 결과가 저장된 신청서는 재채점하거나 기존 결과를 덮어쓰지 않고 저장된 결과를 반환합니다.',
      '수동 호출은 AI 채점을 다시 실행하는 복구 수단이며 사람이 점수를 직접 입력하거나 판정을 대신하지 않습니다.',
      'AI 호출이 실패하면 오류 코드와 안내를 표시하고 신청서 원본 및 제출 기록은 보존합니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2027. 01. 01.',
    version: '1차 AI 정식 평가 자동 실행·복구 개선',
    title: '진급 신청서 제출 후 1차 AI 평가 자동 실행 및 재시도',
    category: '중요 오류 수정 · AI 평가 안정화',
    description: '신청서 제출 뒤 백그라운드 평가 작업이 실행되지 않거나 중단되면 AI 점수와 항목별 근거가 저장되지 않은 채 평가 중으로 남을 수 있던 흐름을 개선했습니다.',
    details: [
      '신청서 제출 후 인증된 신청자 상세 화면에서 1차 AI 정식 평가 API를 자동 호출합니다. Cloudflare 응답 종료에 의존하는 분리형 after 작업만으로 평가를 처리하지 않습니다.',
      '일시적인 AI 공급자·네트워크 오류가 발생하면 자동으로 최대 3회 재시도합니다. 공급자 요청 자체의 일시 오류 재시도도 유지합니다.',
      '이미 AI 평가 결과가 저장된 신청서는 중복 채점하지 않으며, DB에서 AI 평가 결과가 없는 대기 건만 원자적으로 저장하도록 보호합니다.',
      'AI 평가 실패 시 신청서와 제출 내용은 보존됩니다. 화면에 실패 원인을 안내하고 새로고침 후 재시도할 수 있습니다.',
      'AI 평가가 완료되면 기존 50점 만점 점수·항목별 평가 근거·종합 의견을 저장하고, 처장·부장 최종 인가·반려 절차는 그대로 유지합니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 29.',
    version: '진급 심의 진행 대장 문서번호 정렬 수정',
    title: '진급 심의 진행 대장을 문서번호 역순으로 통일',
    category: '오류 수정 · 목록 정렬',
    description: '진급 심의 진행 대장에 신청 상태나 등록 순서가 섞여 문서번호가 불규칙하게 표시되던 문제를 수정했습니다.',
    details: [
      '모든 신청 건을 문서번호의 연도와 일련번호 기준으로 정렬합니다.',
      '가장 큰 문서번호가 목록 맨 위에 표시되고, ROKA-HR-2026-001처럼 가장 오래된 번호는 맨 아래에 표시됩니다.',
      '상태 필터와 문서번호·닉네임·부대 검색을 사용해도 동일한 정렬 순서를 유지합니다.',
      '신청서 내용, 점수, 진행 상태, 문서번호 자체는 변경하지 않습니다.',
    ],
    icon: Wrench,
  },

  {
    date: '2026. 12. 29.',
    version: '문서번호·최종 인가번호 순차 발급',
    title: '공식 문서번호와 인가번호를 순번으로 발급',
    category: '시스템 개선 · 번호 발급 체계',
    description: '무작위로 발급되던 문서번호와 최종 인가번호를 연도별 순차 번호로 변경하고, 기존 기록도 시간순으로 재정렬합니다.',
    details: [
      '문서번호는 ROKA-HR-연도-001 형식으로, 최종 인가번호는 육본인사-연도-0001 형식으로 발급합니다.',
      '기존 문서번호는 신청 생성 시각 순서로, 기존 인가번호는 최종 결재 시각 순서로 재정렬합니다.',
      '기존 번호를 재정렬한 뒤 각 연도의 마지막 번호 다음부터 새 번호를 이어서 발급합니다.',
      '부대별 신청 관리번호는 기존의 부대별 독립 순번 체계를 유지합니다.',
      '내부 데이터베이스 식별자(UUID), 군번 등 별도 인적 식별번호, 점수·시간 값은 변경하지 않습니다.',
      '사이트의 보고서와 이후 발송되는 웹훅에는 변경된 번호를 표시합니다. 이미 발송된 과거 웹훅 메시지는 원본 기록 보존을 위해 수정하지 않습니다.',
    ],
    icon: Wrench,
  },

  {
    date: '2026. 12. 29.',
    version: '기존 승인 기록의 진급 기준 판정 오류 수정',
    title: '기존 인가 정정 판정에도 현재 35·30·70점 기준 적용',
    category: '중요 오류 수정 · 최종 인가 정정',
    description: '이미 승인된 기록의 기준 미달 여부를 검사할 때 과거 2차 40점 기준이 남아 있던 오류를 수정했습니다.',
    details: [
      '기존 승인 기록의 정정 대상 판정도 현재 기준 상수(1차 35점, 2차 30점, 총점 70점)를 사용합니다.',
      '1차·2차·총점이 모두 현재 기준을 충족하면 기존 인가 취소 및 반려 안내가 표시되지 않습니다.',
      '최종 인가 화면의 안내 문구도 실제 적용 중인 기준값을 사용하도록 변경했습니다.',
    ],
    icon: Wrench,
  },

  {
    date: '2026. 12. 29.',
    version: '진급 심사 합격 기준 변경',
    title: '1차 35점 · 2차 30점 · 최종 합산 70점 기준 적용',
    category: '중요 제도 변경 · 진급 심사 기준',
    description: '진급 심사의 단계별 최소 점수와 최종 합산 커트라인을 변경했습니다. 최종 진급 인가를 받으려면 아래 세 가지 조건을 모두 충족해야 합니다.',
    details: [
      '1차 서류심사: 50점 만점 중 35점 이상이어야 합니다.',
      '2차 AI 구술 면접: 50점 만점 중 30점 이상이어야 합니다.',
      '최종 종합점수: 1차와 2차 점수 합계 100점 만점 중 70점 이상이어야 합니다.',
      '세 조건 중 하나라도 충족하지 못하면 최종 진급 인가가 제한되며, 최종 결재 단계에서 인가할 수 없습니다.',
      '2차 점수가 30점 미만이면 2차 미통과로 분류하고, 30점 이상이면 최종 인가 대기 절차로 진행합니다.',
      '변경된 기준은 서버의 최종 인가 검증과 Supabase·데모 저장소 처리에 동일하게 적용됩니다.',
    ],
    icon: Wrench,
  },

  {
    date: '2026. 12. 27.',
    version: '1차 점수 정정 후 최종 인가 절차 보완',
    title: '점수 정정만으로 1차 통과 처리되지 않도록 수정',
    category: '중요 오류 수정 · 심의 절차 보안',
    description: '1차 AI 평가 점수를 정정한 뒤에도 처장·부장의 최종 인가 또는 반려를 반드시 거치도록 상태 전환과 최종 점수 계산을 바로잡았습니다.',
    details: [
      'STAGE1_REVIEWING 상태에서 점수를 정정하면 심의 대기 상태를 유지하고, 정정된 점수가 최종 인가 화면에 반영됩니다.',
      '기존 1차 미통과 건을 정정하면 자동으로 2차 면접을 열지 않고 STAGE1_REVIEWING으로 되돌려 처장·부장의 재인가를 요구합니다.',
      '최종 인가 시 DB에 저장된 5개 정정 점수를 합산해 35점 통과 기준을 판정합니다.',
      'AI 원본 평가와 정정 전후 값 및 정정 사유는 감사기록에 보존합니다.',
      '35점 미만은 처장·부장이 불합격 권고를 인가해야 1차 미통과가 확정됩니다. 판정 반려는 심의 상태를 유지합니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 27.',
    version: '신청자별 1차 점수 정정 상태 분리',
    title: '다른 신청자의 점수 정정 화면에 이전 점수가 남는 문제 수정',
    category: '오류 수정 · 화면 상태 초기화',
    description: '한 신청자의 1차 AI 점수 정정 화면에서 입력한 점수가 다른 신청자의 심의철로 이동했을 때 그대로 표시될 수 있던 문제를 수정했습니다.',
    details: [
      '신청서 상세 화면에서 다른 신청자로 이동하면 신청서 및 면접 데이터가 새 신청자 기준으로 갱신됩니다.',
      '1차 점수 정정 입력 폼을 신청자별로 분리해 이전 신청자의 35점 등 입력값이 다음 신청자에게 이어지지 않도록 했습니다.',
      '각 신청자의 기존 저장 점수와 AI 원본 평가 결과는 서로 독립적으로 표시됩니다.',
      '기존 점수 저장·정정 사유·감사기록·권한 및 최종 인가 절차는 변경하지 않았습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 27.',
    version: '처장·부장 전용 1차 AI 점수 정정',
    title: '최종 인가 센터에서 1차 평가 점수 정정 가능',
    category: '권한 기능 추가 · 감사기록 보강',
    description: '최종 인가 센터에서 인사심의처장·인사참모부장이 1차 AI 평가의 세부 점수를 정정할 수 있도록 개선했습니다.',
    details: [
      '점수 정정은 처장·부장 권한으로만 가능하며 별도 정정 사유를 필수 입력해야 합니다.',
      '정정 시 현재 심의 단계와 2차 면접 기록은 변경하지 않습니다.',
      'AI가 생성한 원본 평가 초안은 보존하고 정정 전후 점수 및 사유를 감사기록에 남깁니다.',
      '정정 요청은 별도 보호 API와 Cloudflare 요청 제한을 거칩니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 26.',
    version: '부대별 진급 심의 관리번호 자동 발급',
    title: '진급 신청자별 고유 관리번호 발급 체계 도입',
    category: '신규 기능 · 신청 관리 개선',
    description: '화이트리스트 등록 시 심의 차수를 직접 입력하던 방식을 부대별 자동 관리번호 발급 방식으로 변경했습니다.',
    details: [
      '관리번호는 소속 부대별로 독립적으로 증가하며 `소속부대-0001` 형식으로 발급됩니다.',
      '진급 신청자 한 명마다 고유 관리번호를 발급합니다.',
      '동일 신청자의 재신청은 이전 번호를 재사용하지 않고 새로운 관리번호를 발급합니다.',
      '기존 신청 내역, AI 평가 결과 및 탈락 기록은 보존됩니다.',
      '발급된 관리번호는 재사용되지 않도록 관리합니다.',
    ],
    icon: Sparkles,
  },
  {
    date: '2026. 12. 14.',
    version: '보안 점검 1차 보완',
    title: '계정 권한·OAuth·AI 요청 보안 강화',
    category: '보안 개선',
    description: '권한 회수 이후 남아 있던 면접 종료 경로를 차단하고 OAuth 이동 주소를 운영 도메인으로 고정했습니다. Cloudflare 요청 제한을 AI 및 인증 경로에 적용했습니다.',
    details: [
      '진급 권한이 회수된 계정은 진급 신청 목록과 개별 심의철·면접 종료 API에 접근할 수 없습니다.',
      'Discord OAuth 콜백은 요청 호스트가 아니라 고정된 운영 주소로만 이동합니다.',
      '로그인·가입 및 AI 평가·면접 API에 Cloudflare 요청 제한을 적용했습니다.',
      '1차 AI 평가 점수와 근거의 수동 변경 기능을 제거하고, 심의관은 인가 또는 반려만 수행합니다.',
      '웹훅 전송 주소를 Discord 공식 HTTPS Webhook 경로로 제한하고, 면접 무결성 이벤트 누적량에 상한을 적용했습니다.',
      '기존 신청서·면접·감사 데이터는 삭제하지 않았습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '디스코드 웹훅 이동 링크 수정',
    title: '디스코드 알림의 심의 시스템 링크를 운영 주소로 통일',
    category: '링크 오류 수정',
    description: '웹훅 알림에 포함되는 상세 심의철 이동 링크가 예전 배포 주소로 연결되지 않도록 Cloudflare Workers 운영 주소를 사용하도록 수정했습니다.',
    details: [
      '디스코드 임베드 제목 링크와 본문 상세 열람 링크에 동일한 운영 주소를 사용합니다.',
      'NEXT_PUBLIC_APP_URL에 과거 Netlify 또는 미리보기 주소가 남아 있어도 웹훅 링크 생성에는 영향을 주지 않습니다.',
      '이후 발송되는 새 웹훅부터 수정된 주소가 적용됩니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '최종 진급 점수 기준 및 인사보고서 보완',
    title: '총점 70점 미만 진급 인가 차단 · AI 평가 세부 내역 보고서 반영',
    category: '중요 절차 수정 · 점수 검증',
    description: '최종 인가 시 1차·2차 단계별 기준과 총점 70점 기준을 서버에서 검증하고, 인사보고서에 AI 세부 점수·평가 근거·면접 문항별 평가를 누락 없이 출력하도록 보완했습니다.',
    details: [
      '1차 35점 이상, 2차 40점 이상, 최종 합산 70점 이상을 모두 충족해야 진급 인가할 수 있습니다.',
      '기준 미달 신청 건은 최종 인가 API에서 차단되며 반려 처리만 가능합니다.',
      '기존 데이터에서 1차 세부 점수가 별도 칼럼에 저장되지 않았더라도 AI 평가 초안 점수와 근거를 보고서에 표시합니다.',
      '2차 AI 종합 평가와 문항별 점수·평가 근거도 인사보고서에 포함합니다.',
      '이미 잘못 인가된 기준 미달 기록은 최종 인가 센터에서 기존 인가를 취소하고 반려 처리할 수 있습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '1차 AI 불합격 권고 결재 절차 수정',
    title: '1차 AI 불합격 권고도 처장·부장 최종 인가 필수',
    category: '중요 절차 수정 · 결재 통제',
    description: '1차 AI 평가 점수가 기준 미달이어도 자동 탈락시키지 않고, 최종 인가 센터에서 처장·부장이 불합격 권고를 인가하거나 AI 판정을 반려하도록 수정했습니다.',
    details: [
      '1차 AI 평가 점수 35점 미만도 최종 인가 센터의 결재 대상에 표시됩니다.',
      'AI 불합격 권고는 처장·부장이 인가해야 1차 미통과로 확정됩니다.',
      'AI 판정을 반려하면 신청서를 1차 심의 진행 상태로 유지해 재평가할 수 있습니다.',
      '불합격 권고가 인가되기 전에는 신청자 계정 권한을 회수하지 않습니다.',
      '이미 1차 미통과로 확정된 기존 신청 건도 최종 인가 센터 목록에서 확인할 수 있습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '2차 AI 평가 인가 절차 화면 수정',
    title: '2차 면접 결과 화면에 최종 인가·반려 버튼 표시',
    category: '중요 기능 수정 · 결재 절차',
    description: '2차 AI 평가는 점수와 통과·미통과 권고만 산출하며, 최종 진급 여부는 반드시 처장·부장이 인가 또는 반려하도록 처리 흐름을 수정했습니다.',
    details: [
      '2차 AI 평가가 끝나면 점수와 AI 권고가 기준 점수 이상·미만과 관계없이 FINAL_APPROVAL_PENDING 상태로 저장됩니다.',
      '면접 기록 화면에 처장·부장 전용 2차 최종 인가·반려 입력란과 버튼을 표시합니다.',
      'AI 점수가 40점 미만이어도 자동 탈락·권한 회수하지 않고, 사람의 최종 인가 또는 반려를 기다립니다.',
      '이전 버전에서 STAGE2_FAILED로 저장된 기존 면접도 심의관 화면에서 최종 인가 또는 반려를 처리할 수 있도록 보완했습니다.',
      '최종 인가·육본 인사보고 센터에서 2차 AI 평가 완료 건을 직접 선택하고 최종 인가 또는 반려할 수 있습니다.',
      '기존 2차 AI 미통과 상태(STAGE2_FAILED)도 최종 인가 센터 목록에 표시하여 처장·부장 결재가 가능하도록 했습니다.',
      '2차 평가 반려 또는 최종 인가를 선택하고 결재 의견을 입력해야 처리할 수 있습니다.',
      '최종 인가 시 진급 승인 및 발령번호 발급, 반려 시 최종 반려로 처리됩니다.',
      '기존 서버 권한 검사와 최종 결재 API를 그대로 사용하며 AI 점수나 면접 기록은 변경하지 않습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '신청자 점수 열람 및 AI 채점 균형 조정',
    title: '육군연락망 본인 등록 건 점수 열람 · AI 평가 기준 완화',
    category: '기능 추가 · 평가 기준 개선',
    description: '육군연락망은 본인이 직접 등록한 진급 신청 건의 1차·2차 단계별 총점을 확인할 수 있으며, AI 채점은 면접 난도와 평가 역량을 유지하면서 과도한 감점을 줄이도록 조정했습니다.',
    details: [
      '육군연락망은 본인이 등록한 화이트리스트 대상자 신청 건에 한해 1차 서류 총점과 2차 구술 총점만 열람할 수 있습니다.',
      '문항별 점수, 평가 근거, AI 분석 내용, 면접 답변 및 심의 의견은 공개하지 않습니다.',
      '2차 AI 평가가 정상 완료되면 최종 심의관 확정 전에도 단계별 총점만 표시합니다.',
      '1차 서류 평가는 외부 증빙 링크나 사소한 설명 누락만으로 과도하게 감점하지 않고, 실제 역할·기여·직무 연관성을 균형 있게 평가합니다.',
      '2차 구술 면접의 질문 수준은 유지하며 핵심 판단이 타당한 답변은 세부 표현이나 일부 누락만으로 과도하게 감점하지 않도록 조정했습니다.',
      '기존 신청서·면접 기록·평가 결과는 삭제하거나 초기화하지 않습니다.',
    ],
    icon: Sparkles,
  },
  {
    date: '2026. 12. 13.',
    version: '2차 미통과 상태값 누락 수정',
    title: 'AI 구술 면접 평가 결과 저장 오류 수정',
    category: '데이터베이스 스키마 수정',
    description: '2차 AI 평가 점수가 기준 미달일 때 사용하는 STAGE2_FAILED 상태값이 실제 데이터베이스 enum에 누락되어 종료 저장이 실패하던 원인을 수정했습니다.',
    details: [
      'Supabase promotion_status enum에 STAGE2_FAILED 값을 추가하는 마이그레이션을 포함했습니다.',
      '2차 미통과는 최종 반려(REJECTED)와 구분해 별도 상태로 저장합니다.',
      '기존 면접 답변 및 신청서 데이터는 변경하거나 삭제하지 않습니다.',
      '마이그레이션 적용 후 동일한 저장 답변으로 AI 평가 및 면접 종료를 재시도할 수 있습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '2차 면접 종료 저장 오류 상세 표시',
    title: '면접 복구 실패 원인 및 저장 상태 진단',
    category: '오류 수정 · 데이터 보존',
    description: 'AI 평가 결과가 생성된 뒤 면접 종료 저장 단계에서 실패하는 경우 일반 안내문 대신 실제 저장 오류와 각 데이터 상태를 확인할 수 있도록 개선했습니다.',
    details: [
      '종료 저장 실패 시 서버가 반환한 실제 오류 메시지를 심의 화면에 표시합니다.',
      '면접 세션과 신청서의 현재 상태를 함께 표시해 어느 단계까지 저장됐는지 확인할 수 있습니다.',
      '기존 면접 답변은 수정하거나 삭제하지 않으며, AI 평가 실패를 불합격으로 처리하지 않습니다.',
      '오류 원인을 확인한 뒤 동일한 원본 답변으로 복구 절차를 이어갈 수 있습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '2차 AI 평가 실패 원인 표시',
    title: '심의관 면접 복구 오류 진단 개선',
    category: '오류 수정 · 재평가 안정화',
    description: '저장된 답변의 AI 평가가 실패했을 때 일반 안내문만 표시되던 문제를 개선했습니다.',
    details: [
      'AI 평가 실패 응답에 실제 공급자 오류 메시지와 오류 코드를 포함해 모델·인증·한도·시간 초과 문제를 구분할 수 있습니다.',
      '심의 상세의 실패 기록에 저장된 AI 평가 오류 사유를 표시합니다.',
      'AI 평가 실패는 0점이나 불합격이 아니며 기존 면접 답변은 보존됩니다.',
      '실패 원인을 수정한 뒤 동일한 저장 기록으로 다시 평가할 수 있습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '심의관 면접 기록 복구 기능',
    title: '미종료 2차 면접의 저장 답변 복구 및 AI 평가',
    category: '중요 기능 추가 · 면접 복구',
    description: '4개 문항의 답변이 모두 저장됐지만 세션이 종료되지 않은 면접을 심의관이 원본 기록 그대로 복구하고 AI 평가를 다시 실행할 수 있습니다.',
    details: [
      '심의 상세의 면접 기록 영역에 저장된 답변으로 면접 복구 및 AI 평가 기능을 추가했습니다.',
      '문항 1~4의 답변 기록이 모두 존재하는 진행 중 세션에서만 복구 기능이 표시됩니다.',
      '원본 대화 기록은 삭제하거나 덮어쓰지 않으며, 중복 답변은 기존 평가 정규화 규칙에 따라 채점 입력에서 제외합니다.',
      'AI 평가 실패 또는 종료 저장 오류가 발생하면 기록을 보존하고 재시도할 수 있으며, Discord 알림 및 권한 후속 처리가 면접 완료 응답을 방해하지 않도록 보완했습니다.',
      'AI 평가 점수는 자동 확정이 아닌 심의 검토용 평가 결과이며 최종 인가·반려는 기존 절차를 따릅니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '2차 면접 종료·채점 오류 수정',
    title: '마지막 답변 후 면접 자동 종료 및 AI 채점 재시도 개선',
    category: '중요 오류 수정 · 면접 안정화',
    description: '4번 문항의 마지막 추가 확인 답변을 제출한 뒤 면접이 종료되지 않거나 HTTP 500으로 답변이 중복 저장될 수 있던 문제를 수정했습니다.',
    details: [
      '마지막 문항의 추가 확인 답변까지 저장되면 전체 면접 기록을 바탕으로 AI가 4개 문항을 평가하고 면접을 종료합니다.',
      'AI 최종 채점이 실패하면 0점 탈락이나 권한 회수로 처리하지 않고, 답변을 보존한 채 평가 재시도를 허용합니다.',
      '서버 오류 후 재시도해도 이미 저장된 답변을 다시 기록하지 않도록 중복 제출 방지 처리를 적용했습니다.',
      '연속 클릭으로 답변 제출 요청이 동시에 발생하는 것도 화면에서 차단합니다.',
      '기존 면접 기록에 남은 동일 질문의 중복 답변은 원문 로그에 보존하되 AI 채점 입력에서는 최초 유효 답변만 반영합니다.',
      '답변이 이미 저장된 동안에는 입력창과 타이머를 잠그고, 저장된 답변으로 AI 처리를 재시도할 수 있습니다.',
      '이미 종료된 면접의 재요청은 기존 종료 기록을 반환해 추가 답변이 쌓이지 않도록 했습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '진급 탈락 계정 권한 회수',
    title: '진급 심사 탈락 시 계정 전체 권한 회수',
    category: '계정 보안 · 권한 관리',
    description: '1차 또는 2차 심사 미통과, 최종 심의 반려가 확정되면 해당 계정의 시스템 접근 권한을 모두 회수하고 재가입 신청 단계로 전환합니다.',
    details: [
      '1차 진급 심사 미통과, 2차 AI 구술 면접 미통과, 최종 진급 심의 반려 시 동일하게 적용됩니다.',
      '육군연락망·부대 간부·심의관·처장 등 기존 역할을 포함해 계정 전체 접근이 차단됩니다.',
      '기존 진급 신청서, AI 평가, 면접 대화 및 감사 이력은 보존됩니다.',
      '기존 화이트리스트 자동 인증을 비활성화해 탈락 직후 권한이 자동 복구되지 않도록 합니다.',
      '재이용하려면 Discord 로그인 후 계정 가입 신청을 새로 제출하고 다시 승인받아야 합니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '2차 면접 최종 처리 복구 수정',
    title: '마지막 답변 후 HTTP 500 발생 시 면접 기록 복구',
    category: '중요 오류 수정 · 데이터 보존',
    description: '마지막 답변 저장 이후 AI 평가·면접 종료·후속 처리 중 예외가 발생해도 응시자가 새 답변을 반복 제출하지 않도록 오류 복구 처리를 보완했습니다.',
    details: [
      '최종 AI 평가 처리 중 예외가 발생하면 저장된 면접 세션을 다시 조회해 응시 화면에 반환합니다.',
      '면접 종료 데이터베이스 저장 이후 감사 로그 등 후속 단계에서 오류가 발생해도 이미 완료된 면접을 HTTP 500으로 숨기지 않습니다.',
      '계정 권한 회수와 Discord 알림은 면접 종료 이후 별도 후속 처리로 분리해 해당 오류가 정상 종료 응답을 막지 않도록 했습니다.',
      '최종 처리 실패 시 기존 답변을 보존하고 입력창을 잠근 상태에서 저장된 답변으로 재시도할 수 있도록 합니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '2차 면접 열람 권한 수정',
    title: '진행 중인 면접의 응시 화면 노출 차단',
    category: '권한 보안 · 오류 수정',
    description: '심의 담당자가 진행 중인 면접 세션을 열람할 때 응시자용 답변 입력·제출 화면까지 노출되던 문제를 수정했습니다.',
    details: [
      '배정된 신청자 본인 계정에만 면접 답변 입력, 제출, 자동 제출 타이머가 활성화됩니다.',
      '심의관·처장·인사참모부장은 진행 중인 질문과 대화 기록을 열람 전용 화면으로 확인합니다.',
      '열람 계정에서는 붙여넣기·탭 이탈 등 응시자 무결성 이벤트를 생성하지 않습니다.',
      '답변 제출 API의 신청자 본인 확인은 그대로 유지됩니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '2차 면접 권한 수정',
    title: '구술 면접 시작 권한 분리',
    category: '권한 보안 · 오류 수정',
    description: '심의관 열람 권한과 응시자 면접 시작 권한을 분리해, 심의 담당자가 신청자 대신 면접을 개시할 수 있던 문제를 수정했습니다.',
    details: [
      '2차 웹 AI 구술 면접 시작은 해당 진급 신청서에 연결된 신청자 본인 계정에서만 가능합니다.',
      '심의관·처장·인사참모부장은 면접 심의 자료를 열람할 수 있지만 응시자 대신 면접을 시작할 수 없습니다.',
      '화면의 시작 버튼 표시뿐 아니라 서버 API에서도 신청자 본인 여부와 진급 응시 권한을 확인합니다.',
      '진급 응시 권한이 중지된 계정은 면접을 시작할 수 없습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '1차 AI 인가 오류 수정',
    title: '1차 AI 평가 점수 저장 및 최종 인가 오류 수정',
    category: '오류 수정 · 안정화',
    description: '처장·부장이 AI 평가 점수와 항목별 근거를 수정한 뒤 저장하거나 최종 인가할 때 발생하던 데이터베이스 오류를 수정했습니다.',
    details: [
      '총점(stage1_total)은 데이터베이스가 5개 평가 항목 점수를 합산해 자동 계산하도록 저장 방식을 바로잡았습니다.',
      '생성 전용 총점 컬럼에 값을 직접 기록하던 코드를 제거해 점수 수정 저장 오류를 해결했습니다.',
      'AI 평가 점수와 항목별 평가 근거 수정 기능은 AI 전담 평가 원칙에 따라 이후 비활성화되었습니다.',
      '최종 인가 시에도 수정된 5개 항목 점수를 기준으로 총점과 35점 통과 여부를 판정하도록 유지했습니다.',
      '최종 인가·반려 이력은 기존 감사 로그에 기록됩니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: 'AI 안정성 개선',
    title: 'AI 평가 및 면접 처리 안정화',
    category: '오류 수정 · 개선',
    description: '1차 서류 AI 사전평가와 2차 웹 AI 구술 면접에서 발생하던 응답 오류를 더 명확하게 처리하도록 개선했습니다.',
    details: [
      'AI 요청이 일시적으로 실패하거나 응답이 잘린 경우 제한적으로 재시도하도록 개선했습니다.',
      'API 키 오류, 모델 설정 오류, 요청 한도 초과, 서버 장애 등을 구분해 안내하도록 변경했습니다.',
      '2차 면접 질문 생성이나 추가 질문 생성이 실패하면 기본 질문으로 대체하고, 심의관에게 대체 사유를 표시합니다.',
      '2차 AI 평가가 실패한 경우 실제 0점으로 오인하지 않도록 미평가 상태로 표시합니다.',
      'AI 요청 실패 시 서버 로그에 안전한 오류 코드와 원인을 남기도록 개선했습니다.',
    ],
    icon: Sparkles,
  },
  {
    date: '2026. 12. 13.',
    version: '1차 심의 개선',
    title: '1차 서류 심의 입력 및 오류 안내 개선',
    category: '오류 수정',
    description: '1차 심의관의 수동 점수 입력과 AI 사전평가 응답 처리를 보완했습니다.',
    details: [
      '1차 점수 입력 항목의 값 처리와 저장 요청 응답 처리를 수정했습니다.',
      'AI 사전평가 요청이 실패했을 때 원인을 확인할 수 있도록 오류 응답을 개선했습니다.',
      '지휘관 종합 의견 점수 선택지를 실제 평가 기준인 2·4·6·8·10점으로 통일했습니다.',
      '면접 및 평가 API가 JSON이 아닌 오류 페이지를 반환해도 화면이 중단되지 않도록 처리했습니다.',
    ],
    icon: Wrench,
  },
  {
    date: '2026. 12. 13.',
    version: '운영 업데이트',
    title: '업데이트 사항 창 추가',
    category: '신규 기능',
    description: '상단 메뉴에서 업데이트 내역을 언제든 확인할 수 있습니다.',
    details: [
      '새로운 업데이트가 배포되면 접속 시 안내 창이 자동으로 표시됩니다.',
      '업데이트 창을 닫은 뒤에도 상단의 업데이트 사항 버튼으로 다시 확인할 수 있습니다.',
      '신규 기능, 개선 사항, 오류 수정 내역을 날짜별로 확인할 수 있는 구조를 마련했습니다.',
    ],
    icon: Bell,
  },
];

export function UpdateNotice() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const seen = window.localStorage.getItem(STORAGE_KEY);
        if (seen !== CURRENT_UPDATE) {
          setUnread(true);
          setOpen(true);
        }
      } catch {
        // 브라우저 저장소를 사용할 수 없는 환경에서도 수동으로 창을 열 수 있습니다.
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function closeNotice() {
    setOpen(false);
    setUnread(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, CURRENT_UPDATE);
    } catch {
      // 저장 실패 시에도 현재 화면에서는 정상적으로 닫습니다.
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative inline-flex items-center gap-2 rounded border border-[#496052] px-3 py-2 text-xs font-semibold text-[#e4ebe6] transition hover:bg-[#294235]"
        aria-label="업데이트 사항 열기"
      >
        <Bell className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">업데이트 사항</span>
        {unread && (
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[#1c3127] bg-[#e7c36f]" />
        )}
      </button>

      {open && (
        <div
          className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-[#101a14]/65 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeNotice();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="update-notice-title"
            className="max-h-[min(760px,90vh)] w-full max-w-2xl overflow-hidden rounded-xl border border-[#dce1da] bg-[#fdfefd] shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[#e5e9e3] bg-[#1c3127] px-5 py-5 text-white sm:px-7">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.2em] text-[#c6d2ca]">
                  ROKA PERSONNEL COMMAND
                </p>
                <h2 id="update-notice-title" className="mt-1 text-xl font-bold">
                  업데이트 사항
                </h2>
                <p className="mt-1 text-xs text-[#d0dbd3]">
                  시스템의 신규 기능과 개선 내역을 확인할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={closeNotice}
                className="rounded p-2 text-[#e1e9e3] transition hover:bg-white/10"
                aria-label="업데이트 창 닫기"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[calc(90vh-150px)] space-y-5 overflow-y-auto px-5 py-6 sm:px-7">
              {updates.map((update, index) => {
                const Icon = update.icon;
                return (
                  <article key={`${update.date}-${update.version}`} className="relative pl-5">
                    <div className="absolute bottom-0 left-0 top-1 w-px bg-[#dce4dc]" />
                    <div className="absolute left-[-5px] top-1 h-3 w-3 rounded-full border-2 border-[#1c3127] bg-white" />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64726a]">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {update.date}
                      </span>
                      <span className="rounded bg-[#eaf0eb] px-2 py-1 text-[10px] font-semibold text-[#1c5136]">
                        {update.category}
                      </span>
                      <span className="text-[10px] font-medium text-[#7b877f]">
                        {update.version}
                      </span>
                    </div>
                    <div className="mt-3 rounded-lg border border-[#e1e7e0] bg-white p-4 sm:p-5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#eef3ee] text-[#1c5136]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <h3 className="text-sm font-bold text-[#17201c]">{update.title}</h3>
                      </div>
                      <p className="mt-3 text-xs leading-6 text-[#4a5750]">
                        {update.description}
                      </p>
                      <ul className="mt-3 space-y-2">
                        {update.details.map((detail) => (
                          <li key={detail} className="flex items-start gap-2 text-xs leading-5 text-[#536158]">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#477557]" />
                            <span>{detail}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#e5e9e3] bg-[#f8faf7] px-5 py-4 sm:px-7">
              <p className="text-[10px] text-[#77837b]">
                변경 사항은 실제 배포 버전을 기준으로 안내됩니다.
              </p>
              <button
                type="button"
                onClick={closeNotice}
                className="inline-flex shrink-0 items-center gap-2 rounded-md bg-[#1c3127] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#14241c]"
              >
                확인
                <Wrench className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
