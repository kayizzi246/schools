'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { LoadError, Loading } from '@/components/dashboard/ui';
import { Button } from '@/components/ui/button';
import { ApiError, api } from '@/lib/api';

/**
 * Reader: PDFs in the browser's viewer, videos streamed. The link is signed for 5 minutes and is refreshed
 * when it runs out, so a copied link stops working quickly.
 */
export default function Reader() {
  const { id } = useParams<{ id: string }>();
  const [file, setFile] = useState<{ url: string; mime: string | null; title: string } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    try {
      setFile(await api<{ url: string; mime: string | null; title: string }>(`/library/${id}/open`));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, 'Could not open this file'));
    }
  }, [id]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 4.5 * 60_000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/dashboard/library"
          className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy"
        >
          <ArrowLeft className="size-4" aria-hidden /> My Library
        </Link>
        {file && (
          <Button variant="outline" size="sm" onClick={() => void load()}>
            Reload
          </Button>
        )}
      </div>
      {error ? (
        <LoadError error={error} retry={load} />
      ) : !file ? (
        <Loading label="Opening…" />
      ) : (
        <>
          <h1 className="text-2xl font-bold">{file.title}</h1>
          {file.mime === 'video/mp4' ? (
            <video
              src={file.url}
              controls
              controlsList="nodownload"
              className="w-full rounded-[12px] bg-[#04140b]"
            />
          ) : (
            <iframe
              src={file.url}
              title={file.title}
              className="h-[78vh] w-full rounded-[12px] border border-line bg-white"
            />
          )}
        </>
      )}
    </div>
  );
}
