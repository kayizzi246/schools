import { BackToTop } from '@/components/layout/back-to-top';
import { CompareBar } from '@/components/listing/compare-bar';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { SmoothScroll } from '@/components/motion/smooth-scroll';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="min-h-[60vh] pb-16 outline-none">
        {children}
      </main>
      <SiteFooter />
      <CompareBar />
      <BackToTop />
      <SmoothScroll />
    </>
  );
}
