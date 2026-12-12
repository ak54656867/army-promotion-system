import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    { error: '부대장 추천 의견은 화이트리스트 등록 단계에서 작성되며, 10점 평가는 인사심의처에서만 진행합니다.' },
    { status: 410 },
  );
}
