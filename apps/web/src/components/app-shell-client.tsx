'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { GA_ID } from '@/lib/analytics';
import { reportClientError } from '@/lib/report-error';

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
const DISMISS_KEY = 'install-dismissed-at';

/**
 * Things every page needs on the client: GA4 (optional), the service worker (production only), the
 * "Add to home screen" prompt on phones, and error reporting for unhandled browser errors.
 */
export function AppShellClient() {
  const path = usePathname();
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
    }
    const onError = (e: ErrorEvent) => reportClientError(e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => reportClientError(e.reason);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      const dismissed = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
      // Phones only, and at most once every 30 days after "Not now".
      if (window.matchMedia('(max-width: 767px)').matches && Date.now() - dismissed > 30 * 864e5)
        setPrompt(e as InstallPrompt);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      window.removeEventListener('beforeinstallprompt', onPrompt);
    };
  }, []);

  // GA4 page views on client-side navigation.
  useEffect(() => {
    const gtag = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
    if (GA_ID && gtag) gtag('event', 'page_view', { page_path: path });
  }, [path]);

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
  };
  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setPrompt(null);
  };

  return (
    <>
      {GA_ID && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA_ID}',{anonymize_ip:true,send_page_view:true});`}
          </Script>
        </>
      )}
      {prompt && !path.startsWith('/dashboard') && (
        <div
          role="dialog"
          aria-label="Install the app"
          className="fixed inset-x-3 bottom-3 z-50 flex items-center gap-3 rounded-[14px] bg-navy p-3 text-white shadow-xl"
        >
          <Download className="size-6 shrink-0 text-orange" aria-hidden />
          <p className="flex-1 text-sm">
            Add the app to your home screen — quick to open, works with a weak signal.
          </p>
          <button
            type="button"
            onClick={() => void install()}
            className="min-h-11 rounded-[9px] bg-orange px-3 font-semibold text-navy"
          >
            Install
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Not now"
            className="grid min-h-11 min-w-11 place-items-center rounded-[9px] hover:bg-white/10"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
      )}
    </>
  );
}
