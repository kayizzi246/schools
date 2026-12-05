import { AnnouncementBar } from './announcement-bar';
import { Logo } from './logo';
import { HeaderActions } from './user-menu';

/** Gradient announcement strip (scrolls away, can be closed) + dark sticky header. */
export function SiteHeader() {
  return (
    <>
      <AnnouncementBar />
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#040d36]/95 backdrop-blur supports-[backdrop-filter]:bg-[#040d36]/90">
        <div className="container-page flex h-16 items-center gap-4 xl:gap-8">
          <Logo />
          <HeaderActions />
        </div>
      </header>
    </>
  );
}
