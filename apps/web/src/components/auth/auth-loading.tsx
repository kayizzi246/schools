/** The shape of a login or sign-up screen with a light band over it, while it loads (owner, 2026-12-29). */
export function AuthLoading() {
  return (
    <div role="status" aria-label="Loading" className="w-full">
      <div className="shimmer h-10 w-4/5 rounded-[12px]" />
      <div className="shimmer mt-3 h-5 w-3/5 rounded-full" />
      <div className="mt-7 grid gap-3">
        <ShimmerRow />
        <ShimmerRow />
      </div>
      <div className="shimmer mx-auto mt-6 h-4 w-1/2 rounded-full" />
    </div>
  );
}

/** One card of a list that is on its way. */
export function ShimmerRow() {
  return (
    <div className="flex min-h-[84px] items-center gap-3.5 rounded-[12px] p-4 ring-2 ring-line ring-inset">
      <span className="shimmer size-11 shrink-0 rounded-[10px]" />
      <span className="min-w-0 flex-1 space-y-2.5">
        <span className="shimmer block h-4 w-3/5 rounded-full" />
        <span className="shimmer block h-3.5 w-2/5 rounded-full" />
      </span>
    </div>
  );
}
