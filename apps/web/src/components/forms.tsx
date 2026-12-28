'use client';

import { useState } from 'react';
import { ApiError, NetworkError } from '@/lib/api';

/** Small helper for forms: tracks submitting state, a top-level error and per-field errors from the API. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setPending(true);
    setError(null);
    setFieldErrors({});
    try {
      return await fn();
    } catch (e) {
      if (e instanceof ApiError) {
        setFieldErrors(e.fieldErrors());
        setError(e.body.errors?.length ? 'Please check the highlighted fields.' : e.message);
      } else setError(e instanceof NetworkError ? e.message : 'Something went wrong. Please try again.');
      return undefined;
    } finally {
      setPending(false);
    }
  }
  return { pending, error, fieldErrors, run, setError };
}

export function FormAlert({
  children,
  tone = 'error',
}: {
  children?: React.ReactNode;
  tone?: 'error' | 'success' | 'info';
}) {
  if (!children) return null;
  const cls =
    tone === 'error'
      ? 'bg-bad-bg text-bad'
      : tone === 'success'
        ? 'bg-ok-bg text-ok'
        : 'bg-info-bg text-info';
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-[9px] px-3 py-2 text-sm font-medium ${cls}`}
    >
      {children}
    </div>
  );
}
