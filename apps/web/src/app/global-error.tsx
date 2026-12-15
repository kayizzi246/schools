'use client';

import { GeistSans } from 'geist/font/sans';
import { useEffect } from 'react';
import { reportClientError } from '@/lib/report-error';

/** Last resort when the root layout itself fails: plain HTML, no app styles. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => reportClientError(error, { digest: error.digest }), [error]);
  return (
    <html lang="en-UG">
      <body
        style={{
          fontFamily: `${GeistSans.style.fontFamily}, system-ui, sans-serif`,
          padding: 32,
          textAlign: 'center',
          color: '#1c2733',
        }}
      >
        <h1>Something went wrong</h1>
        <p>Please try again in a moment.</p>
        <button
          type="button"
          onClick={reset}
          style={{
            minHeight: 44,
            padding: '0 20px',
            borderRadius: 9,
            border: 0,
            background: '#f39c32',
            color: '#14532d',
            fontWeight: 600,
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
