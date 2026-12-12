export default function Loading() {
  return (
    <main
      role="status"
      aria-live="polite"
      aria-label="페이지 불러오는 중"
      className="min-h-[calc(100vh-4rem)] bg-[#f4f5f2] px-4 py-6 sm:px-8 sm:py-8"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-6 flex items-center gap-3">
          <span className="h-8 w-1 rounded-full bg-[#8f6f32]" />
          <div className="h-7 w-56 animate-pulse rounded bg-[#dce2dc]" />
        </div>
        <div className="mb-6 h-24 animate-pulse rounded-lg border border-[#e1e6df] bg-white" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-lg border border-[#e1e6df] bg-white"
            />
          ))}
        </div>
        <div className="mt-6 flex items-center gap-2 text-xs font-medium text-[#65736a]">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#8f6f32]" />
          육군인사참모부 시스템을 불러오는 중입니다…
        </div>
      </div>
    </main>
  );
}
