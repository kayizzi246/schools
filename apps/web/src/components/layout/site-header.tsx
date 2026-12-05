import { Logo } from './logo';
import { HeaderActions } from './user-menu';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 bg-navy">
      <div className="container-page flex h-16 items-center gap-6">
        <Logo />
        <HeaderActions />
      </div>
    </header>
  );
}
