import { AnnouncementBar } from './announcement-bar';
import { Logo } from './logo';
import { HeaderActions } from './user-menu';

/** Gradient announcement strip (scrolls away, can be closed) + dark sticky header. */
export function SiteHeader() {
  return (
    <>
      <AnnouncementBar />
      <header className="sticky top-0 z-30 bg-[#050a24]">
        <div className="container-page flex h-16 items-center gap-4 xl:gap-8">
          <Logo />
          <HeaderActions />
        </div>
      </header>
    </>
  );
}
