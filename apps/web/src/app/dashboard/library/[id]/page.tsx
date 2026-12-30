'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download } from 'lucide-react';
import { LoadError, Loading } from '@/components/dashboard/ui';
import { Button } from '@/components/ui/button';
import { ApiError, api } from '@/lib/api';

/**
 * Reader: PDFs in the browser's viewer, videos streamed. The link is signed for 5 minutes, so a copied link stops
 * working quickly. The page is never reloaded while somebody reads; a video asks for a new link when its own ran out
 * and goes on where it was. Phones cannot show a PDF inside a page: there it is a button that opens the file.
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

  useEffect(() => void load(), [load]);

  const video = useRef<HTMLVideoElement>(null);
  /** Where the video was, and when it last asked for a new link (not in a circle when the file is broken). */
  const at = useRef(0);
  const asked = useRef(0);
  const again = () => {
    if (Date.now() - asked.current < 60_000) return;
    asked.current = Date.now();
    at.current = video.current?.currentTime ?? 0;
    void load();
  };

  const [opening, setOpening] = useState(false);
  const download = async () => {
    setOpening(true);
    try {
      window.location.href = (await api<{ url: string }>(`/library/${id}/open?download=1`)).url;
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, 'Could not open this file'));
    } finally {
      setOpening(false);
    }
  };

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
              ref={video}
              src={file.url}
              controls
              onError={again}
              onLoadedMetadata={(e) => {
                if (at.current) e.currentTarget.currentTime = at.current;
              }}
              controlsList="nodownload"
              className="w-full rounded-[12px] bg-[#04140b]"
            />
          ) : (
            <>
              <Button
                className="min-h-12 w-full sm:w-auto"
                onClick={() => void download()}
                disabled={opening}
              >
                <Download className="size-4" aria-hidden /> {opening ? 'Please wait…' : 'Download the PDF'}
              </Button>
              <p className="text-[15px] text-muted md:hidden">It opens from your phone’s downloads.</p>
              <iframe
                src={file.url}
                title={file.title}
                className="h-[78vh] w-full rounded-[12px] border border-line bg-white max-md:hidden"
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
