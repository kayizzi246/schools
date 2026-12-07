import { AnnouncementBar } from './announcement-bar';
import { Logo } from './logo';
import { HeaderActions } from './user-menu';

/**
 * Announcement strip (scrolls away, can be closed) + a floating white pill header that stays at the top.
 * The header itself is transparent around the pill, so the page shows behind it.
 */
export function SiteHeader() {
  return (
    <>
      <AnnouncementBar />
      <header className="sticky top-0 z-30 px-3 pt-3 md:px-5">
        <div className="relative mx-auto flex h-16 w-full max-w-[1240px] items-center gap-4 rounded-full bg-white/95 pr-2.5 pl-5 shadow-[0_10px_30px_-12px_rgba(9,30,108,.25)] ring-1 ring-navy/[0.06] backdrop-blur md:pl-6 xl:gap-6">
          <Logo dark />
          <HeaderActions />
        </div>
      </header>
    </>
  );
}
