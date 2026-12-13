import { NextResponse } from 'next/server';

// AI evaluation is immutable after generation. Human reviewers may authorize or
// reject the AI result, but may not alter scores or rationales.
export async function POST() {
  return NextResponse.json(
    { error: 'AI 평가 점수와 근거는 수정할 수 없습니다. 처장·부장은 평가 결과의 인가 또는 반려만 수행할 수 있습니다.' },
    { status: 410 },
  );
}
