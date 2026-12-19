import { BackToTop } from '@/components/layout/back-to-top';
import { IntentPrefetch } from '@/components/layout/intent-prefetch';
import { CompareBar } from '@/components/listing/compare-bar';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { siteContent } from '@/lib/site-content';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const content = await siteContent();
  return (
    <>
      <SiteHeader strip={content} />
      <main id="main" tabIndex={-1} className="min-h-[60vh] pb-10 outline-none">
        {children}
      </main>
      <SiteFooter content={content} />
      <CompareBar />
      <BackToTop />
      <IntentPrefetch />
    </>
  );
}
