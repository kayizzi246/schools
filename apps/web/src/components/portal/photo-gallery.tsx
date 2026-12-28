'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Crown,
  ImagePlus,
  Pencil,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { SelectField, TextField } from '@/components/dashboard/fields';
import { ConfirmButton } from '@/components/dashboard/ui';
import { FormAlert } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { ApiError, api } from '@/lib/api';
import { featureIcon } from '@/lib/feature-icons';
import { cn } from '@/lib/utils';
import { people, type Kind, type Photo } from './types';

const msg = (e: unknown) =>
  e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong';

/** What is being uploaded now: the photo's place in the batch and its own progress. */
export interface UploadState {
  n: number;
  of: number;
  pct: number;
}

/**
 * The photos as a picture wall (owner, 2026-12-15: "advanced design and very easy"): the cover is the large one, the
 * last tile adds more, a tap on a photo opens everything that can be done with it. Dragging changes the order.
 */
export function PhotoGallery({
  kind,
  photos,
  limit,
  facilities,
  accept,
  maxMB,
  uploading,
  onUpload,
  onOrder,
  more,
  act,
}: {
  kind: Kind;
  photos: Photo[];
  limit: number;
  facilities: { slug: string; name: string }[];
  accept: readonly string[];
  maxMB: number;
  uploading: UploadState | null;
  onUpload: (files: FileList) => void;
  onOrder: (ids: string[]) => void;
  /** What the next plan adds; none on the top plan. */
  more?: { count: number; plan: string; href: string };
  act: (fn: () => Promise<unknown>, success?: string) => Promise<void>;
}) {
  const reduce = useReducedMotion();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const room = limit - photos.length;
  const ids = photos.map((p) => p.id);
  const at = openId ? ids.indexOf(openId) : -1;
  const open = at >= 0 ? photos[at]! : null;

  const swap = (from: number, to: number) => {
    if (to < 0 || to >= ids.length) return;
    const next = [...ids];
    [next[from], next[to]] = [next[to]!, next[from]!];
    onOrder(next);
  };
  const drop = (target: string) => {
    if (!dragId || dragId === target) return;
    const next = ids.filter((x) => x !== dragId);
    next.splice(ids.indexOf(target), 0, dragId);
    setDragId(null);
    onOrder(next);
  };

  return (
    <div
      onDragOver={(e) => {
        if (room > 0 && e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        setOver(false);
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        onUpload(e.dataTransfer.files);
      }}
    >
      <input
        ref={input}
        id="photo-input"
        type="file"
        multiple
        tabIndex={-1}
        aria-label="Choose photos"
        accept={accept.join(',')}
        className="sr-only"
        onChange={(e) => {
          if (e.target.files?.length) onUpload(e.target.files);
          e.target.value = '';
        }}
      />
      <ol
        className="grid grid-flow-row-dense grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3"
        aria-label="Photos in display order"
      >
        {photos.map((p, i) => (
          <motion.li
            key={p.id}
            layout={!reduce}
            initial={reduce ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: dragId === p.id ? 0.5 : 1, scale: 1 }}
            transition={{ duration: 0.3, delay: Math.min(i, 8) * 0.03 }}
            className={cn('min-w-0', p.isCover && 'col-span-2 row-span-2')}
          >
            <button
              type="button"
              draggable
              onDragStart={() => setDragId(p.id)}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => dragId && e.preventDefault()}
              onDrop={() => drop(p.id)}
              onClick={() => setOpenId(p.id)}
              className="group relative block aspect-[4/3] h-full w-full cursor-pointer overflow-hidden rounded-[12px] bg-[#e6ebf0] focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs, already resized */}
              <img
                src={p.isCover ? p.url : p.thumb}
                alt=""
                draggable={false}
                loading="lazy"
                className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              {p.isCover && (
                <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-orange px-2.5 py-1 text-[13px] font-bold text-on-orange">
                  <Star className="size-3.5 fill-current" aria-hidden /> Cover
                </span>
              )}
              <span
                aria-hidden
                className="absolute top-2.5 right-2.5 grid size-9 place-items-center rounded-full bg-[#ffffff] text-[#14532d] shadow transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-visible:opacity-100"
              >
                <Pencil className="size-4" />
              </span>
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pt-6 pb-2.5 text-left text-[14px] font-semibold text-white">
                <span className="sr-only">Edit photo {i + 1}: </span>
                <span className="block truncate">{p.caption || 'Add a caption'}</span>
              </span>
            </button>
          </motion.li>
        ))}
        {(room > 0 || uploading) && (
          <li
            className={cn(
              'min-w-0',
              photos.length === 0 && (more ? 'col-span-2 md:col-span-3' : 'col-span-2 md:col-span-4'),
            )}
          >
            <button
              type="button"
              disabled={Boolean(uploading)}
              onClick={() => input.current?.click()}
              className={cn(
                'add-photo group relative flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[16px] p-3 text-center focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none disabled:cursor-default',
                photos.length === 0 ? 'h-full min-h-[240px]' : 'aspect-[4/3] h-full',
                over && 'is-over',
              )}
            >
              {uploading ? (
                <span role="status" className="w-full max-w-[180px]">
                  <span className="block text-[23px] leading-none font-bold text-ink tabular-nums">
                    {uploading.pct}%
                  </span>
                  <span className="mt-1 block text-[13.5px] text-muted">
                    Photo {uploading.n} of {uploading.of}
                  </span>
                  <span
                    aria-hidden
                    className="dark-track mt-2.5 block h-2 overflow-hidden rounded-full bg-[#dfe6ec]"
                  >
                    <span
                      className="block h-full rounded-full bg-[#22a559] transition-[width] duration-300"
                      style={{ width: `${uploading.pct}%` }}
                    />
                  </span>
                </span>
              ) : (
                <>
                  <span className="grid size-11 place-items-center rounded-full bg-orange text-on-orange transition-transform group-hover:scale-110">
                    <ImagePlus className="size-5" aria-hidden />
                  </span>
                  <span
                    className={cn(
                      'font-extrabold text-ink',
                      photos.length === 0 ? 'text-[20px]' : 'text-[15.5px]',
                    )}
                  >
                    {over
                      ? 'Let go to add them'
                      : photos.length === 0
                        ? 'Add your first photo'
                        : 'Add photos'}
                  </span>
                  <span className="text-[13.5px] leading-snug text-muted">
                    {room} more {room === 1 ? 'fits' : 'fit'}
                    {photos.length === 0 && ` · up to ${maxMB} MB each`}
                  </span>
                </>
              )}
            </button>
          </li>
        )}
        {/* The places the next plan opens, where the next photo would go. */}
        {more && !uploading && (
          <li className={cn('min-w-0', photos.length === 0 && 'col-span-2 md:col-span-1')}>
            <Link
              href={more.href}
              className={cn(
                'on-green group flex h-full w-full flex-col items-center justify-center gap-1 rounded-[16px] bg-hero p-3 text-center text-white focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none',
                photos.length === 0 ? 'min-h-[150px]' : 'aspect-[4/3]',
              )}
            >
              <span className="dash-cta grid size-11 place-items-center rounded-full transition-transform group-hover:scale-110 motion-reduce:transition-none">
                <Crown className="size-5" aria-hidden />
              </span>
              <span className="mt-1 text-[18px] leading-tight font-[800]">+{more.count} photos</span>
              <span className="text-[14px] text-white/85">with {more.plan}</span>
            </Link>
          </li>
        )}
      </ol>
      {photos.length > 0 && (
        <p className="mt-3 text-[14px] text-muted">
          Tap to edit.
          {photos.length > 1 && <span className="max-md:hidden"> Drag to reorder.</span>}
        </p>
      )}

      <Dialog.Root open={Boolean(open)} onOpenChange={(v) => !v && setOpenId(null)}>
        {open && (
          <PhotoEditor
            // A new form for each photo, the same one while its place or cover changes.
            key={open.id}
            kind={kind}
            photo={open}
            place={at}
            count={photos.length}
            facilities={facilities}
            onMove={(d) => swap(at, at + d)}
            act={act}
            onClose={() => setOpenId(null)}
          />
        )}
      </Dialog.Root>
    </div>
  );
}

function PhotoEditor({
  kind,
  photo,
  place,
  count,
  facilities,
  onMove,
  act,
  onClose,
}: {
  kind: Kind;
  photo: Photo;
  place: number;
  count: number;
  facilities: { slug: string; name: string }[];
  onMove: (d: -1 | 1) => void;
  act: (fn: () => Promise<unknown>, success?: string) => Promise<void>;
  onClose: () => void;
}) {
  const [caption, setCaption] = useState(photo.caption ?? '');
  const [facility, setFacility] = useState(photo.facilitySlug ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = `/manage/${kind}/photos/${photo.id}`;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(url, {
        method: 'PATCH',
        json: {
          caption: caption.trim() || null,
          ...(kind === 'school' && { facilitySlug: facility || null }),
        },
      });
    } catch (e) {
      setError(msg(e));
      setBusy(false);
      return;
    }
    onClose();
    await act(async () => undefined, 'Photo saved');
  };

  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0a0a0a]/45 backdrop-blur-[3px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
      <Dialog.Content
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          // The title takes the focus, so no button shows a focus ring on opening.
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector('h2')?.focus();
        }}
        className="dash-main fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-[24px] bg-white text-ink data-[state=open]:animate-in data-[state=open]:fade-in-0 md:inset-auto md:top-1/2 md:left-1/2 md:w-[min(880px,calc(100vw-32px))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px] md:data-[state=open]:zoom-in-95"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 py-2 pr-3 pl-5">
          <Dialog.Title tabIndex={-1} className="text-[19px] font-bold text-ink outline-none">
            Photo {place + 1} of {count}
          </Dialog.Title>
          <Dialog.Close
            aria-label="Close"
            className="grid size-11 cursor-pointer place-items-center rounded-full text-muted hover:bg-page hover:text-ink"
          >
            <X className="size-5" aria-hidden />
          </Dialog.Close>
        </div>
        <form
          className="grid min-h-0 flex-1 gap-4 overflow-y-auto px-4 pb-4 md:grid-cols-[1.15fr_1fr]"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] bg-[#e6ebf0]">
              {/* eslint-disable-next-line @next/next/no-img-element -- storage URL, already resized */}
              <img src={photo.url} alt={photo.caption ?? ''} className="size-full object-cover" />
            </div>
            {photo.ai ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[14px] text-muted">
                <span>We made this photo clearer with AI.</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    void act(() => api(`${url}/ai`, { method: 'DELETE' }), 'Your own photo is back')
                  }
                >
                  Use my own photo
                </Button>
              </div>
            ) : (
              photo.small && (
                <p className="mt-3 text-[14px] text-muted">
                  This photo is small and can look unclear on a computer. If you have the original from the
                  camera, upload that one instead.
                </p>
              )
            )}
            {count > 1 && (
              <div className="mt-3 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  disabled={place === 0}
                  onClick={() => onMove(-1)}
                >
                  <ArrowLeft className="size-4" aria-hidden /> Earlier
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  disabled={place === count - 1}
                  onClick={() => onMove(1)}
                >
                  Later <ArrowRight className="size-4" aria-hidden />
                </Button>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-3">
            <FormAlert>{error}</FormAlert>
            <TextField
              label="Caption"
              value={caption}
              onChange={setCaption}
              maxLength={120}
              placeholder="e.g. Our science lab"
            />
            {kind === 'school' && (
              <SelectField
                label="Facility in this photo"
                icon={Building2}
                value={facility}
                onChange={setFacility}
                placeholder="Not a facility"
                options={facilities.map((f) => ({
                  value: f.slug,
                  label: f.name,
                  icon: featureIcon(f.name),
                }))}
              />
            )}
            {photo.isCover ? (
              <p className="flex items-center gap-2 text-[14px] font-semibold text-ok">
                <Star className="size-4 fill-current" aria-hidden /> Cover photo: {people(kind).many} see it
                first
              </p>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => void act(() => api(`${url}/cover`, { method: 'POST' }), 'Cover photo changed')}
              >
                <Star className="size-4" aria-hidden /> Make this the cover
              </Button>
            )}
            <div className="mt-auto flex items-center gap-2 pt-2">
              <Button type="submit" className="flex-1" disabled={busy}>
                <Check className="size-4" aria-hidden /> {busy ? 'Saving…' : 'Save'}
              </Button>
              <ConfirmButton
                variant="danger"
                confirmLabel="Delete"
                onConfirm={async () => {
                  await act(() => api(url, { method: 'DELETE' }), 'Photo deleted');
                  onClose();
                }}
              >
                <Trash2 className="size-4" aria-hidden />
                <span className="sr-only">Delete photo</span>
              </ConfirmButton>
            </div>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
