import { NextResponse } from 'next/server';

// Legacy endpoint: opinions are now captured in the whitelist and AI-scored for Stage 1.
// The final score is confirmed by a personnel reviewer through the Stage 1 scoring endpoint.
export async function POST() {
  return NextResponse.json(
    { error: '부대장 종합의견은 화이트리스트 등록 단계에서 입력합니다. AI 평가 후 심의관이 점수를 확정합니다.' },
    { status: 410 }
  );
}
