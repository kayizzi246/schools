/**
 * Shown the moment a link is tapped, while the next page loads (the header and footer stay). On slow phones this
 * makes the tap feel answered instead of stuck.
 */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse motion-reduce:animate-none">
      <div className="-mt-[var(--header-h)] bg-[#100e0f] pt-[var(--header-h)]">
        <div className="container-page flex flex-col items-center gap-3 py-10">
          <div className="h-8 w-3/4 max-w-md rounded-full bg-white/10" />
          <div className="h-4 w-2/3 max-w-sm rounded-full bg-white/10" />
          <div className="mt-3 h-12 w-full max-w-3xl rounded-full bg-white/15" />
        </div>
      </div>
      <div className="container-page space-y-3 py-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 rounded-[16px] bg-white p-3 ring-1 ring-[#e3e8ee]">
            <div className="size-14 shrink-0 rounded-[12px] bg-[#eef1f4]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded-full bg-[#eef1f4]" />
              <div className="h-3 w-1/3 rounded-full bg-[#eef1f4]" />
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
