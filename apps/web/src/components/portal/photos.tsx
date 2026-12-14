'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, FileText, ImagePlus, Star, Trash2, Upload } from 'lucide-react';
import { UPLOAD_KINDS, label } from '@edu/shared';
import { SelectField, TextField } from '@/components/dashboard/fields';
import { ConfirmButton, Empty, Loading, PageHeader, Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, api } from '@/lib/api';
import { date } from '@/lib/format';
import { MB, uploadFile } from '@/lib/upload';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { NeedsListing } from './pages';
import { PlanLock } from './plan-lock';
import { base, type Kind, type Photo } from './types';
import { useListing } from './use-listing';

const msg = (e: unknown) =>
  e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong';

export function PortalPhotos({ kind }: { kind: Kind }) {
  const { data, error, loading, reload, setData } = useListing(kind);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const docInput = useRef<HTMLInputElement>(null);
  const [doc, setDoc] = useState({ name: '', kind: 'REGISTRATION_CERTIFICATE' });
  const [video, setVideo] = useState<string | null>(null);
  const brochureInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const lists = useApi<{ facilities: { slug: string; name: string }[] }>('/lists');

  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind={kind} error={error} retry={reload} />;

  const photos = [...data.photos].sort((a, b) => a.sortOrder - b.sortOrder);
  const room = data.photoLimit - photos.length;
  const rule = UPLOAD_KINDS.photo;

  const upload = async (files: FileList | File[]) => {
    setErr(null);
    setOk(null);
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (!list.length)
      return setErr(room <= 0 ? `Your plan allows ${data.photoLimit} photos.` : 'Choose image files.');
    let done = 0;
    for (const f of list) {
      if (!(rule.types as readonly string[]).includes(f.type)) {
        setErr(`${f.name}: use JPG, PNG or WebP`);
        continue;
      }
      if (f.size > rule.maxMB * MB) {
        setErr(`${f.name}: larger than ${rule.maxMB} MB`);
        continue;
      }
      try {
        setBusy(`Uploading ${f.name}…`);
        const key = await uploadFile(`/manage/${kind}/uploads`, 'photo', f, (p) =>
          setBusy(`Uploading ${f.name}… ${p}%`),
        );
        await api(`/manage/${kind}/photos`, { method: 'POST', json: { key } });
        done++;
      } catch (e) {
        setErr(`${f.name}: ${msg(e)}`);
      }
    }
    setBusy(null);
    if (done) setOk(`${done} photo${done > 1 ? 's' : ''} added. Smaller versions are being prepared.`);
    await reload();
  };

  const saveOrder = async (ids: string[]) => {
    setData({
      ...data,
      photos: ids.map((id, i) => ({ ...photos.find((p) => p.id === id)!, sortOrder: i })),
    } as typeof data);
    try {
      await api(`/manage/${kind}/photos/order`, { method: 'PUT', json: { ids } });
    } catch (e) {
      setErr(msg(e));
      await reload();
    }
  };
  const move = (i: number, d: -1 | 1) => {
    const ids = photos.map((p) => p.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    void saveOrder(ids);
  };
  const drop = (target: Photo) => {
    if (!dragId || dragId === target.id) return;
    const ids = photos.map((p) => p.id).filter((x) => x !== dragId);
    ids.splice(ids.indexOf(target.id), 0, dragId);
    setDragId(null);
    void saveOrder(ids);
  };
  const act = async (fn: () => Promise<unknown>, success?: string) => {
    setErr(null);
    setOk(null);
    try {
      await fn();
      if (success) setOk(success);
      await reload();
    } catch (e) {
      setErr(msg(e));
    }
  };

  const uploadDoc = async (file: File) => {
    if (!doc.name.trim()) return setErr('Give the document a name first');
    const r = UPLOAD_KINDS.document;
    if (!(r.types as readonly string[]).includes(file.type) || file.size > r.maxMB * MB)
      return setErr(`Documents: PDF, JPG or PNG under ${r.maxMB} MB`);
    setBusy(`Uploading ${file.name}…`);
    await act(
      async () => {
        const key = await uploadFile(`/manage/${kind}/uploads`, 'document', file, (p) =>
          setBusy(`Uploading ${file.name}… ${p}%`),
        );
        await api(`/manage/${kind}/documents`, {
          method: 'POST',
          json: { key, name: doc.name, docKind: doc.kind },
        });
        setDoc({ ...doc, name: '' });
      },
      data.status === 'VERIFIED' ? 'Document uploaded. Our team will check it.' : 'Document uploaded.',
    );
    setBusy(null);
  };

  return (
    <>
      <PageHeader
        title="Photos & documents"
        intro={`${photos.length} of ${data.photoLimit} photos on your plan. The first photo is the cover in search results.`}
        actions={
          data.planCode !== 'FEATURED' ? (
            <Link href={`${base(kind)}/plans`} className={buttonVariants({ variant: 'outline' })}>
              Get more photos
            </Link>
          ) : null
        }
      />
      <div className="space-y-5">
        <FormAlert>{err}</FormAlert>
        <Toast>{ok}</Toast>
        {busy && <Toast tone="info">{busy}</Toast>}

        <Panel title="Logo">
          <div className="flex flex-wrap items-center gap-4">
            <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-[16px] border border-line bg-white p-1.5">
              {data.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- logo from storage, small
                <img src={data.logoUrl} alt="Your logo" className="h-full w-full object-contain" />
              ) : (
                <ImagePlus className="size-8 text-muted" aria-hidden />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-sm text-muted">
                A square logo or crest (PNG, JPG or WebP, under {UPLOAD_KINDS.logo.maxMB} MB). It shows on
                your page and on the search results.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="navy" onClick={() => logoInput.current?.click()} disabled={Boolean(busy)}>
                  <Upload className="size-4" aria-hidden /> {data.logoUrl ? 'Replace logo' : 'Upload logo'}
                </Button>
                {data.logoUrl && (
                  <ConfirmButton
                    variant="danger"
                    confirmLabel="Remove"
                    onConfirm={() =>
                      act(() => api(`/manage/${kind}/logo`, { method: 'DELETE' }), 'Logo removed')
                    }
                  >
                    Remove
                  </ConfirmButton>
                )}
              </div>
            </div>
          </div>
          <input
            ref={logoInput}
            type="file"
            accept={UPLOAD_KINDS.logo.types.join(',')}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              if (!(UPLOAD_KINDS.logo.types as readonly string[]).includes(file.type))
                return setErr('Logo: use a PNG, JPG or WebP picture');
              if (file.size > UPLOAD_KINDS.logo.maxMB * MB)
                return setErr(`Logo: the picture must be under ${UPLOAD_KINDS.logo.maxMB} MB`);
              setBusy(`Uploading ${file.name}…`);
              void act(async () => {
                const key = await uploadFile(`/manage/${kind}/uploads`, 'logo', file, (p) =>
                  setBusy(`Uploading ${file.name}… ${p}%`),
                );
                await api(`/manage/${kind}/logo`, { method: 'PUT', json: { key } });
              }, 'Logo saved').finally(() => setBusy(null));
            }}
          />
        </Panel>

        <Panel title="Photos">
          <div
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('Files')) {
                e.preventDefault();
                setDrag(true);
              }
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              if (!e.dataTransfer.files.length) return;
              e.preventDefault();
              setDrag(false);
              void upload(e.dataTransfer.files);
            }}
            className={cn(
              'flex flex-col items-center gap-2 rounded-[14px] border-2 border-dashed p-6 text-center',
              drag ? 'border-orange bg-warn-bg/40' : 'border-line bg-page',
            )}
          >
            <ImagePlus className="size-8 text-muted" aria-hidden />
            <p className="font-semibold">Drag photos here</p>
            <p className="text-sm text-muted">
              JPG, PNG or WebP up to {rule.maxMB} MB. Classrooms, labs, dormitories, sports. Real photos work
              best.
            </p>
            <input
              ref={input}
              type="file"
              accept={rule.types.join(',')}
              multiple
              className="sr-only"
              id="photo-input"
              onChange={(e) => e.target.files && void upload(e.target.files)}
              disabled={room <= 0 || Boolean(busy)}
            />
            <Button onClick={() => input.current?.click()} disabled={room <= 0 || Boolean(busy)}>
              <Upload className="size-4" aria-hidden /> Choose photos
            </Button>
          </div>

          {photos.length === 0 ? (
            <div className="mt-4">
              <Empty>No photos yet.</Empty>
            </div>
          ) : (
            <ol
              className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
              aria-label="Photos in display order"
            >
              {photos.map((p, i) => (
                <li
                  key={p.id}
                  draggable
                  onDragStart={() => setDragId(p.id)}
                  onDragOver={(e) => dragId && e.preventDefault()}
                  onDrop={() => drop(p)}
                  className={cn(
                    'overflow-hidden rounded-[14px] border bg-white',
                    dragId === p.id ? 'border-orange opacity-60' : 'border-line',
                  )}
                >
                  <div className="relative aspect-[4/3] bg-page">
                    {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs, already resized */}
                    <img
                      src={p.thumb}
                      alt={p.caption ?? `Photo ${i + 1}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    {p.isCover && (
                      <Badge tone="amber" className="absolute top-2 left-2">
                        Cover
                      </Badge>
                    )}
                  </div>
                  <div className="space-y-2 p-3">
                    <CaptionField kind={kind} photo={p} onError={setErr} />
                    {kind === 'school' && (
                      <FacilityField photo={p} facilities={lists.data?.facilities ?? []} onError={setErr} />
                    )}
                    <div className="flex flex-wrap gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-9 px-0"
                        aria-label="Move earlier"
                        disabled={i === 0}
                        onClick={() => move(i, -1)}
                      >
                        <ArrowUp className="size-4" aria-hidden />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-9 px-0"
                        aria-label="Move later"
                        disabled={i === photos.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <ArrowDown className="size-4" aria-hidden />
                      </Button>
                      {!p.isCover && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            void act(
                              () => api(`/manage/${kind}/photos/${p.id}/cover`, { method: 'POST' }),
                              'Cover photo changed',
                            )
                          }
                        >
                          <Star className="size-4" aria-hidden /> Make cover
                        </Button>
                      )}
                      <ConfirmButton
                        variant="danger"
                        confirmLabel="Delete"
                        onConfirm={() =>
                          act(
                            () => api(`/manage/${kind}/photos/${p.id}`, { method: 'DELETE' }),
                            'Photo deleted',
                          )
                        }
                      >
                        <Trash2 className="size-4" aria-hidden />
                        <span className="sr-only">Delete photo</span>
                      </ConfirmButton>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        {data.kind === 'school' && (
          <Panel title="Flier / school profile">
            <PlanLock plan={data.planCode} feature="flier">
              Upload a flier or prospectus that parents can download from your page.
            </PlanLock>
            <p className="mb-3 text-sm text-muted">
              Your flier, prospectus or school profile (PDF or picture). Parents can download it from your
              school page.
            </p>
            {data.profileDoc && (
              <div className="mb-3 flex flex-wrap items-center gap-3 rounded-[9px] border border-line px-3 py-2">
                <FileText className="size-5 text-muted" aria-hidden />
                <a
                  href={data.profileDoc.url}
                  target="_blank"
                  rel="noopener"
                  className="font-semibold text-navy hover:underline"
                >
                  {data.profileDoc.name}
                </a>
                <span className="ml-auto">
                  <ConfirmButton
                    variant="danger"
                    confirmLabel="Remove"
                    onConfirm={() =>
                      act(
                        () => api('/manage/school/profile-doc', { method: 'DELETE' }),
                        'School profile removed',
                      )
                    }
                  >
                    Remove
                  </ConfirmButton>
                </span>
              </div>
            )}
            <input
              ref={brochureInput}
              type="file"
              accept={UPLOAD_KINDS.brochure.types.join(',')}
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (
                  !(UPLOAD_KINDS.brochure.types as readonly string[]).includes(file.type) ||
                  file.size > UPLOAD_KINDS.brochure.maxMB * MB
                )
                  return setErr(`Flier: a PDF or picture under ${UPLOAD_KINDS.brochure.maxMB} MB`);
                setBusy(`Uploading ${file.name}…`);
                void act(async () => {
                  const key = await uploadFile('/manage/school/uploads', 'brochure', file, (p) =>
                    setBusy(`Uploading ${file.name}… ${p}%`),
                  );
                  await api('/manage/school/profile-doc', {
                    method: 'PUT',
                    json: { key, name: file.name.replace(/\.(pdf|jpe?g|png|webp)$/i, '') || 'School flier' },
                  });
                }, 'Flier uploaded. Parents can download it now.').finally(() => setBusy(null));
              }}
            />
            <Button
              variant="navy"
              onClick={() => brochureInput.current?.click()}
              disabled={Boolean(busy) || !data.planFeatures.flier}
            >
              <Upload className="size-4" aria-hidden /> {data.profileDoc ? 'Replace flier' : 'Upload flier'}
            </Button>
          </Panel>
        )}

        {data.kind === 'school' && (
          <Panel title="School video">
            <PlanLock plan={data.planCode} feature="video">
              Show a video of your school on your page.
            </PlanLock>
            <p className="mb-3 text-sm text-muted">
              Paste a link to your video on YouTube, Facebook or Vimeo. Parents can play it on your school
              page.
            </p>
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const url = (video ?? data.videoUrl ?? '').trim();
                void act(
                  () => api('/manage/school/video', { method: 'PUT', json: { url: url || null } }),
                  url ? 'Video saved. It now plays on your school page.' : 'Video removed',
                ).then(() => setVideo(null));
              }}
            >
              <label className="min-w-0 flex-1 basis-64">
                <span className="mb-1.5 block text-sm font-semibold text-ink">Video link</span>
                <Input
                  type="url"
                  inputMode="url"
                  placeholder="https://www.youtube.com/watch?v=…"
                  value={video ?? data.videoUrl ?? ''}
                  onChange={(e) => setVideo(e.target.value)}
                  disabled={!data.planFeatures.video}
                />
              </label>
              <Button type="submit" variant="navy" disabled={!data.planFeatures.video || video === null}>
                Save video
              </Button>
              {data.videoUrl && (
                <ConfirmButton
                  variant="danger"
                  confirmLabel="Remove"
                  onConfirm={() =>
                    act(
                      () => api('/manage/school/video', { method: 'PUT', json: { url: null } }),
                      'Video removed',
                    )
                  }
                >
                  Remove
                </ConfirmButton>
              )}
            </form>
          </Panel>
        )}

        <Panel title="Documents (private)">
          <p className="mb-3 text-sm text-muted">
            Registration certificate, licence or{' '}
            {kind === 'school' ? 'UNEB centre number letter' : 'NCHE accreditation'}. Only our verification
            team sees these. New documents on a live listing are checked before they count.
          </p>
          {data.documents.length > 0 && (
            <ul className="mb-4 divide-y divide-line rounded-[9px] border border-line">
              {data.documents.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                  <FileText className="size-5 text-muted" aria-hidden />
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noopener"
                    className="font-semibold text-navy hover:underline"
                  >
                    {d.name}
                  </a>
                  <span className="text-sm text-muted">
                    {label(d.kind)} · {date(d.createdAt)}
                  </span>
                  <span className="ml-auto">
                    <ConfirmButton
                      variant="danger"
                      confirmLabel="Delete"
                      onConfirm={() =>
                        act(
                          () => api(`/manage/${kind}/documents/${d.id}`, { method: 'DELETE' }),
                          'Document deleted',
                        )
                      }
                    >
                      Delete
                    </ConfirmButton>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <TextField
              label="Document name"
              value={doc.name}
              onChange={(v) => setDoc({ ...doc, name: v })}
              placeholder="e.g. Ministry registration 2019"
            />
            <SelectField
              label="Type"
              value={doc.kind}
              onChange={(v) => setDoc({ ...doc, kind: v })}
              options={['REGISTRATION_CERTIFICATE', 'LICENCE', 'ACCREDITATION', 'OTHER'].map((k) => ({
                value: k,
                label: label(k),
              }))}
            />
            <div>
              <input
                ref={docInput}
                type="file"
                accept={UPLOAD_KINDS.document.types.join(',')}
                className="sr-only"
                id="doc-input"
                onChange={(e) => e.target.files?.[0] && void uploadDoc(e.target.files[0])}
              />
              <Button variant="navy" onClick={() => docInput.current?.click()} disabled={Boolean(busy)}>
                <Upload className="size-4" aria-hidden /> Upload document
              </Button>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}

function CaptionField({ kind, photo, onError }: { kind: Kind; photo: Photo; onError: (m: string) => void }) {
  const [value, setValue] = useState(photo.caption ?? '');
  const [saved, setSaved] = useState(false);
  const save = async () => {
    if ((photo.caption ?? '') === value.trim()) return;
    try {
      await api(`/manage/${kind}/photos/${photo.id}`, {
        method: 'PATCH',
        json: { caption: value.trim() || null },
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (e) {
      onError(msg(e));
    }
  };
  return (
    <div className="relative">
      <label htmlFor={`cap-${photo.id}`} className="sr-only">
        Caption
      </label>
      <Input
        id={`cap-${photo.id}`}
        value={value}
        maxLength={120}
        placeholder="Caption (optional)"
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => void save()}
        className="min-h-9 text-sm"
      />
      {saved && <span className="absolute top-2 right-2 text-xs text-ok">Saved</span>}
    </div>
  );
}

/** Schools: which facility a photo shows, so it appears under "School facilities" on the school page. */
function FacilityField({
  photo,
  facilities,
  onError,
}: {
  photo: Photo;
  facilities: { slug: string; name: string }[];
  onError: (m: string) => void;
}) {
  const [value, setValue] = useState(photo.facilitySlug ?? '');
  const change = async (v: string) => {
    setValue(v);
    try {
      await api(`/manage/school/photos/${photo.id}`, {
        method: 'PATCH',
        json: { facilitySlug: v || null },
      });
    } catch (e) {
      setValue(photo.facilitySlug ?? '');
      onError(msg(e));
    }
  };
  return (
    <div>
      <label htmlFor={`fac-${photo.id}`} className="sr-only">
        Facility shown
      </label>
      <select
        id={`fac-${photo.id}`}
        value={value}
        onChange={(e) => void change(e.target.value)}
        className="min-h-9 w-full rounded-[9px] border border-line bg-white px-2 text-sm"
      >
        <option value="">Facility shown: none</option>
        {facilities.map((f) => (
          <option key={f.slug} value={f.slug}>
            {f.name}
          </option>
        ))}
      </select>
    </div>
  );
}
