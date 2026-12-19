'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect } from 'react';
import { reportClientError } from '@/lib/report-error';

/** Errors inside any page: friendly message, retry, and a report to the error tracker (if configured). */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  useEffect(() => reportClientError(error, { digest: error.digest }), [error]);
  return (
    <div className="container-page py-10 text-center" role="alert">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="mx-auto mt-2 max-w-md text-muted">
        Please try again. If it keeps happening, check your connection or come back in a few minutes.
      </p>
      <div className="mt-5 flex justify-center gap-3">
        <button
          type="button"
          // refresh() fetches the page's data again from the server; reset() alone only re-draws the failed part.
          onClick={() =>
            startTransition(() => {
              router.refresh();
              reset();
            })
          }
          className="min-h-11 rounded-[9px] bg-orange px-4 font-semibold text-on-orange"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-[9px] border border-line bg-white px-4 font-semibold"
        >
          Home
        </Link>
      </div>
    </div>
  );
}
