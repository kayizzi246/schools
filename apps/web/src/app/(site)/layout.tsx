import { BackToTop } from '@/components/layout/back-to-top';
import { IntentPrefetch } from '@/components/layout/intent-prefetch';
import { CompareBar } from '@/components/listing/compare-bar';
import { SaveDialog } from '@/components/listing/save-dialog';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { siteContent } from '@/lib/site-content';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const content = await siteContent();
  return (
    <>
      <SiteHeader strip={content} />
      {/* flow-root: a page band that reaches up under the header does not pull the whole <main> with it, so nothing
          jumps when the loading shape makes way for the page. */}
      <main id="main" tabIndex={-1} className="flow-root section-b min-h-[60vh] outline-none">
        {children}
      </main>
      <SiteFooter content={content} />
      <SaveDialog />
      <CompareBar />
      <BackToTop />
      <IntentPrefetch />
    </>
  );
}
