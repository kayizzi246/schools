import { BackToTop } from '@/components/layout/back-to-top';
import { IntentPrefetch } from '@/components/layout/intent-prefetch';
import { CompareBar } from '@/components/listing/compare-bar';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';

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
      <IntentPrefetch />
    </>
  );
}
