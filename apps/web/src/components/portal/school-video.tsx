'use client';

import { useEffect, useRef, useState } from 'react';
import { Link2, Loader2, Upload } from 'lucide-react';
import { UPLOAD_KINDS, videoEmbedUrl } from '@edu/shared';
import { ConfirmButton } from '@/components/dashboard/ui';
import { FormAlert } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { MB, uploadFile } from '@/lib/upload';
import { cn } from '@/lib/utils';
import type { SchoolData } from './types';

const RULE = UPLOAD_KINDS.schoolVideo;
/** Some phones and Windows give no type, or an odd one, for a video file: then the name decides. */
const BY_NAME: Record<string, (typeof RULE.types)[number]> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  '3gp': 'video/3gpp',
  mkv: 'video/x-matroska',
};
const typeOf = (f: File) =>
  (RULE.types as readonly string[]).includes(f.type)
    ? f.type
    : BY_NAME[f.name.split('.').pop()?.toLowerCase() ?? ''];

/**
 * The school video (Premium; owner, 2026-12-15): upload a file, which the server makes small enough for phones, or
 * paste a link. One video at a time: a new one replaces the old one, which keeps playing until the new one is ready.
 */
export function SchoolVideo({
  data,
  reload,
  act,
}: {
  data: SchoolData;
  reload: () => Promise<unknown> | void;
  act: (fn: () => Promise<unknown>, success?: string) => Promise<void>;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [way, setWay] = useState<'file' | 'link'>(data.videoUrl ? 'link' : 'file');
  const [link, setLink] = useState<string | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const embed = data.videoUrl ? videoEmbedUrl(data.videoUrl) : null;
  const working = data.videoProcessing;

  // Compressing takes a few minutes at most: look every few seconds until it is done.
  useEffect(() => {
    if (!working) return;
    const t = window.setInterval(() => void reload(), 5000);
    return () => window.clearInterval(t);
  }, [working, reload]);

  // Leaving the page would stop the upload.
  useEffect(() => {
    if (pct === null) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pct]);

  const upload = async (f: File) => {
    setProblem(null);
    const type = typeOf(f);
    if (!type) return setProblem('Choose a video file: MP4, MOV, WebM, 3GP or MKV.');
    if (f.size > RULE.maxMB * MB)
      return setProblem(
        `This video is ${Math.ceil(f.size / MB)} MB. The limit is ${RULE.maxMB} MB: cut it shorter, or put it on YouTube and paste the link.`,
      );
    setPct(0);
    await act(async () => {
      const key = await uploadFile(
        '/manage/school/uploads',
        'schoolVideo',
        type === f.type ? f : new File([f], f.name, { type }),
        setPct,
      );
      await api('/manage/school/video', { method: 'POST', json: { key } });
    });
    setPct(null);
  };

  return (
    <div className="space-y-4">
      {(data.videoFile || embed) && (
        <div className="max-w-[560px]">
          <div className="aspect-video overflow-hidden rounded-[14px] bg-black">
            {data.videoFile ? (
              <video
                key={data.videoFile.url}
                src={data.videoFile.url}
                poster={data.videoFile.poster ?? undefined}
                controls
                playsInline
                preload="none"
                aria-label="Your school video"
                className="h-full w-full"
              />
            ) : (
              <iframe
                src={embed!}
                title="Your school video"
                loading="lazy"
                allow="encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="h-full w-full"
              />
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">Parents see this video on your school page.</p>
            <ConfirmButton
              variant="danger"
              confirmLabel="Remove"
              onConfirm={() =>
                act(
                  () => api('/manage/school/video', { method: 'PUT', json: { url: null } }),
                  'Video removed',
                ).then(() => setLink(null))
              }
            >
              Remove video
            </ConfirmButton>
          </div>
        </div>
      )}

      {working ? (
        <p
          role="status"
          className="flex items-center gap-2.5 rounded-[12px] bg-page px-4 py-3 text-sm text-ink"
        >
          <Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
          Making your video smaller so it plays fast on phones. This can take a few minutes; you can leave
          this page.
        </p>
      ) : (
        <>
          {(problem ?? data.videoError) && <FormAlert>{problem ?? data.videoError}</FormAlert>}
          <div role="group" aria-label="How to add your video" className="flex flex-wrap gap-2">
            {(
              [
                ['file', 'Upload a video', Upload],
                ['link', 'Paste a link', Link2],
              ] as const
            ).map(([key, text, Icon]) => (
              <button
                key={key}
                type="button"
                aria-pressed={way === key}
                disabled={pct !== null}
                onClick={() => setWay(key)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors',
                  way === key ? 'bg-navy text-white' : 'bg-page text-ink hover:bg-line',
                )}
              >
                <Icon className="size-4" aria-hidden /> {text}
              </button>
            ))}
          </div>

          {way === 'file' ? (
            <div>
              <input
                ref={file}
                type="file"
                accept="video/*,.mkv"
                aria-label="Video file"
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void upload(f);
                }}
              />
              <p className="mb-3 text-sm text-muted">
                Up to {RULE.maxMB} MB and 10 minutes. We make it smaller for you, so it plays fast on phones.
              </p>
              {pct === null ? (
                <Button variant="navy" onClick={() => file.current?.click()}>
                  <Upload className="size-4" aria-hidden />
                  {data.videoFile || embed ? 'Upload a new video' : 'Choose video'}
                </Button>
              ) : (
                <div className="max-w-[560px]">
                  <div
                    role="progressbar"
                    aria-label="Uploading video"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2 overflow-hidden rounded-full bg-line"
                  >
                    <div
                      className="h-full rounded-full bg-[#1d7a45] transition-[width]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-sm text-ink">Uploading… {pct}%. Keep this page open.</p>
                </div>
              )}
            </div>
          ) : (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const url = (link ?? '').trim();
                if (!url) return;
                void act(
                  () => api('/manage/school/video', { method: 'PUT', json: { url } }),
                  'Video saved. It now plays on your school page.',
                ).then(() => setLink(null));
              }}
            >
              <label className="min-w-0 flex-1 basis-64">
                <span className="mb-1.5 block text-sm font-semibold text-ink">
                  Link to your video on YouTube, Facebook or Vimeo
                </span>
                <Input
                  type="url"
                  inputMode="url"
                  placeholder="https://www.youtube.com/watch?v=…"
                  value={link ?? data.videoUrl ?? ''}
                  onChange={(e) => setLink(e.target.value)}
                />
              </label>
              <Button type="submit" variant="navy" disabled={!link?.trim()}>
                Save video
              </Button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
