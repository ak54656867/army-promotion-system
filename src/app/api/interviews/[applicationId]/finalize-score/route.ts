import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    { error: '2차 평가는 AI가 자동으로 채점·판정합니다. 사람은 최종 인가 또는 반려만 수행합니다.' },
    { status: 410 }
  );
}
