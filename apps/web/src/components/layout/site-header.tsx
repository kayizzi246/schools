import { AnnouncementBar } from './announcement-bar';
import { Logo } from './logo';
import { HeaderActions } from './user-menu';

/** Gradient announcement strip (scrolls away) + white sticky header. */
export function SiteHeader() {
  return (
    <>
      <AnnouncementBar />
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="container-page flex h-16 items-center gap-8">
          <Logo dark />
          <HeaderActions />
        </div>
      </header>
    </>
  );
}
