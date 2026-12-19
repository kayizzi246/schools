/**
 * Shown the moment a link is tapped, while the next page loads (the header and footer stay). Shaped like the search
 * pages (dark band with title, white search bar, results on the tinted band), so the page that arrives replaces it
 * without a jump. On slow phones this makes the tap feel answered instead of stuck.
 */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="min-h-screen animate-pulse motion-reduce:animate-none">
      <div className="-mt-[var(--header-h)] bg-hero pt-[var(--header-h)]">
        <div className="container-page flex flex-col gap-3 py-3 md:items-center md:py-5">
          <div className="h-10 w-full rounded-[14px] bg-white/[.08] md:h-11 md:w-[420px] md:rounded-full" />
          <div className="mt-1 h-8 w-2/3 max-w-sm rounded-full bg-white/15 md:h-10" />
          <div className="h-4 w-5/6 max-w-xl rounded-full bg-white/10" />
        </div>
      </div>
      <div className="bg-white shadow-[0_6px_16px_-12px_rgba(15,63,34,.35)]">
        <div className="container-wide flex gap-3 py-3">
          <div className="h-12 flex-1 rounded-full bg-[#eef1f4]" />
          <div className="hidden h-12 w-32 rounded-full bg-[#eef1f4] md:block" />
          <div className="hidden h-12 w-40 rounded-full bg-[#eef1f4] md:block" />
          <div className="hidden h-12 w-36 rounded-full bg-[#eef1f4] lg:block" />
          <div className="h-12 w-12 rounded-full bg-[#d5e6db] md:w-32" />
        </div>
      </div>
      <div className="bg-[#f4f7f5]">
        <div className="container-wide grid gap-5 py-6 md:py-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 rounded-[16px] bg-white p-3">
                <div className="size-14 shrink-0 rounded-[12px] bg-[#eef1f4]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 rounded-full bg-[#eef1f4]" />
                  <div className="h-3 w-1/3 rounded-full bg-[#eef1f4]" />
                </div>
                <div className="hidden h-11 w-24 rounded-[9px] bg-[#fde4c3] sm:block" />
              </div>
            ))}
          </div>
          <div className="hidden h-64 rounded-[16px] bg-[#dfe9e2] lg:block" />
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
