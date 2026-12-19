import type { Metadata } from 'next';
import Link from 'next/link';
import { WifiOff } from 'lucide-react';

export const metadata: Metadata = { title: 'You are offline', robots: { index: false } };

/** Shown by the service worker when there is no connection and the page was never opened before. */
export default function OfflinePage() {
  return (
    <div className="container-page py-10 text-center">
      <WifiOff className="mx-auto size-12 text-muted" aria-hidden />
      <h1 className="mt-3 text-2xl font-bold">No internet connection</h1>
      <p className="mx-auto mt-2 max-w-md text-muted">
        Pages and searches you opened recently still work. Connect to the internet to see the latest schools,
        courses and materials.
      </p>
      <Link
        href="/"
        className="mt-5 inline-flex min-h-11 items-center rounded-[9px] bg-orange px-4 font-semibold text-on-orange"
      >
        Try again
      </Link>
    </div>
  );
}
