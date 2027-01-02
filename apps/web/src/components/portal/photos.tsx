'use client';

import { useRef, useState } from 'react';
import { FileText, ImagePlus, Upload } from 'lucide-react';
import {
  INSTITUTION_PHOTO_LIMIT,
  PLAN_NAMES,
  UPLOAD_KINDS,
  label,
  schoolPlan,
  type ListingPlanCode,
} from '@edu/shared';
import { FillBar } from '@/components/dashboard/animated';
import { SelectField, TextField } from '@/components/dashboard/fields';
import { ConfirmButton, Loading, PageHeader, Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { ApiError, api } from '@/lib/api';
import { date } from '@/lib/format';
import { MB, uploadFile } from '@/lib/upload';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { NeedsListing } from './pages';
import { UpgradeCard } from './plan-lock';
import { nextPlan } from './sales';
import { PhotoGallery, type UploadState } from './photo-gallery';
import { SchoolVideo } from './school-video';
import { base, type Kind } from './types';
import { useListing } from './use-listing';

const photoLimit = (kind: Kind, plan: ListingPlanCode) =>
  kind === 'school' ? schoolPlan(plan).photos : INSTITUTION_PHOTO_LIMIT[plan];
const msg = (e: unknown) =>
  e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong';

export function PortalPhotos({
  kind,
  only,
}: {
  kind: Kind;
  /** In the pop-up of a step on the home page: just this part. */
  only?: 'logo' | 'photos' | 'video' | 'flier';
}) {
  const { data, error, loading, reload, setData } = useListing(kind);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [uploading, setUploading] = useState<UploadState | null>(null);
  const docInput = useRef<HTMLInputElement>(null);
  const [doc, setDoc] = useState({ name: '', kind: 'REGISTRATION_CERTIFICATE' });
  const brochureInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const lists = useApi<{ facilities: { slug: string; name: string }[] }>('/lists');

  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind={kind} error={error} retry={reload} />;

  const photos = [...data.photos].sort((a, b) => a.sortOrder - b.sortOrder);
  const room = data.photoLimit - photos.length;
  const rule = UPLOAD_KINDS.photo;
  /** The AI step runs after the upload, so say that the picture can still change. */
  const later = data.imageAi
    ? 'AI is now making it clearer. Look again in a few minutes.'
    : 'Smaller versions are being prepared.';
  const next = nextPlan(kind, data.editPlan);
  const locked = data.kind === 'school' && !data.planFeatures.video && !data.planFeatures.flier;

  const upload = async (files: FileList | File[]) => {
    setErr(null);
    setOk(null);
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (!list.length) return setErr(room <= 0 ? `At most ${data.photoLimit} photos.` : 'Choose image files.');
    let done = 0;
    for (const [i, f] of list.entries()) {
      if (!(rule.types as readonly string[]).includes(f.type)) {
        setErr(`${f.name}: use JPG, PNG or WebP`);
        continue;
      }
      if (f.size > rule.maxMB * MB) {
        setErr(`${f.name}: larger than ${rule.maxMB} MB`);
        continue;
      }
      try {
        setUploading({ n: i + 1, of: list.length, pct: 0 });
        const key = await uploadFile(`/manage/${kind}/uploads`, 'photo', f, (pct) =>
          setUploading({ n: i + 1, of: list.length, pct }),
        );
        await api(`/manage/${kind}/photos`, { method: 'POST', json: { key } });
        done++;
      } catch (e) {
        setErr(`${f.name}: ${msg(e)}`);
      }
    }
    setUploading(null);
    if (done) setOk(`${done} photo${done > 1 ? 's' : ''} added. ${later}`);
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
          json: {
            key,
            name: (doc.name.trim() || file.name.replace(/\.[a-z]+$/i, '') || label(doc.kind)).slice(0, 120),
            docKind: doc.kind,
          },
        });
        setDoc({ ...doc, name: '' });
      },
      data.status === 'VERIFIED' ? 'Document uploaded. Our team will check it.' : 'Document uploaded.',
    );
    setBusy(null);
  };

  return (
    <>
      <PageHeader title="Photos & documents" intro="The first photo is your cover." />
      <div className="space-y-4">
        <FormAlert>{err}</FormAlert>
        <Toast>{ok}</Toast>
        {busy && <Toast tone="info">{busy}</Toast>}

        <div
          className={cn(
            'grid grid-cols-[minmax(0,1fr)] items-start gap-4',
            !only && 'xl:grid-cols-[300px_minmax(0,1fr)] xl:gap-4',
          )}
        >
          {(!only || only === 'logo') && (
            <Panel title={only ? undefined : 'Logo'}>
              <div className="flex flex-wrap items-center gap-4 xl:flex-col xl:items-stretch">
                <div className="relative grid size-28 shrink-0 place-items-center overflow-hidden rounded-[18px] border border-line bg-white p-2 xl:mx-auto xl:size-40">
                  {data.logoUrl ? (
                    // Out of the flow: a tall or wide logo is shown whole and never grows out of its box.
                    // eslint-disable-next-line @next/next/no-img-element -- logo from storage, small
                    <img
                      src={data.logoUrl}
                      alt="Your logo"
                      className="absolute inset-0 size-full object-contain p-2.5 xl:p-3.5"
                    />
                  ) : (
                    <ImagePlus className="size-8 text-muted" aria-hidden />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-sm text-muted xl:text-center">
                    Square picture, up to {UPLOAD_KINDS.logo.maxMB} MB
                  </p>
                  <div className="flex flex-wrap gap-2 xl:justify-center">
                    <Button
                      variant="navy"
                      onClick={() => logoInput.current?.click()}
                      disabled={Boolean(busy)}
                    >
                      <Upload className="size-4" aria-hidden />{' '}
                      {data.logoUrl ? 'Replace logo' : 'Upload logo'}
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
                  {data.logoAi && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-muted">
                      <span>Made clearer with AI. Please check the words.</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void act(
                            () => api(`/manage/${kind}/logo/ai`, { method: 'DELETE' }),
                            'Your own logo is back',
                          )
                        }
                      >
                        Use my own logo
                      </Button>
                    </div>
                  )}
                </div>
              </div>
              <input
                ref={logoInput}
                type="file"
                aria-label="Choose a logo"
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
                  void act(
                    async () => {
                      const key = await uploadFile(`/manage/${kind}/uploads`, 'logo', file, (p) =>
                        setBusy(`Uploading ${file.name}… ${p}%`),
                      );
                      await api(`/manage/${kind}/logo`, { method: 'PUT', json: { key } });
                    },
                    data.imageAi ? `Logo saved. ${later}` : 'Logo saved',
                  ).finally(() => setBusy(null));
                }}
              />
            </Panel>
          )}

          {(!only || only === 'photos') && (
            <Panel
              title={only ? undefined : 'Photos'}
              actions={
                <span className="flex items-center gap-3">
                  <span className="w-24 max-sm:hidden">
                    <FillBar
                      value={(photos.length / data.photoLimit) * 100}
                      className="bg-[#22a559]"
                      track="bg-[#e3e8ee] dark-track"
                    />
                  </span>
                  <span className="text-[15px] font-extrabold text-ink tabular-nums">
                    {photos.length} of {data.photoLimit}
                  </span>
                </span>
              }
            >
              <PhotoGallery
                kind={kind}
                photos={photos}
                limit={data.photoLimit}
                facilities={lists.data?.facilities ?? []}
                accept={rule.types}
                maxMB={rule.maxMB}
                uploading={uploading}
                onUpload={(files) => void upload(files)}
                onOrder={(ids) => void saveOrder(ids)}
                more={
                  next && photoLimit(kind, next) > data.photoLimit
                    ? {
                        count: photoLimit(kind, next) - data.photoLimit,
                        plan: PLAN_NAMES[next],
                        href: `${base(kind)}/plans?buy=${next}`,
                      }
                    : undefined
                }
                act={act}
              />
            </Panel>
          )}
        </div>

        {/* Flier and video come with the same plan: one card instead of two locked panels. */}
        {!only && locked && (
          <UpgradeCard to="FEATURED" title="Show your school in a video">
            Plus a flier parents can download.
          </UpgradeCard>
        )}

        {(!only || only === 'flier') && data.kind === 'school' && !locked && (
          <Panel title={only ? undefined : 'Flier / school profile'}>
            <p className="mb-3 text-sm text-muted">PDF or picture. Parents can download it.</p>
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
              aria-label="Choose a flier"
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
                    json: {
                      key,
                      name: file.name.replace(/\.(pdf|jpe?g|png|webp)$/i, '') || 'School flier',
                    },
                  });
                }, 'Flier uploaded. Parents can download it now.').finally(() => setBusy(null));
              }}
            />
            <Button variant="navy" onClick={() => brochureInput.current?.click()} disabled={Boolean(busy)}>
              <Upload className="size-4" aria-hidden /> {data.profileDoc ? 'Replace flier' : 'Upload flier'}
            </Button>
          </Panel>
        )}

        {(!only || only === 'video') && data.kind === 'school' && !locked && (
          <Panel title={only ? undefined : 'School video'}>
            <SchoolVideo data={data} reload={reload} act={act} />
          </Panel>
        )}

        {!only && (
          <Panel title="Documents (private)">
            <p className="mb-3 text-sm text-muted">
              Certificate, licence or {kind === 'school' ? 'UNEB centre letter' : 'NCHE accreditation'}. Only
              we see them.
            </p>
            {data.documents.length > 0 && (
              <ul className="mb-3 divide-y divide-line rounded-[9px] border border-line">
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
                label="Document name (optional)"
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
                  aria-label="Choose a document"
                  accept={UPLOAD_KINDS.document.types.join(',')}
                  className="sr-only"
                  id="doc-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void uploadDoc(file);
                  }}
                />
                <Button variant="navy" onClick={() => docInput.current?.click()} disabled={Boolean(busy)}>
                  <Upload className="size-4" aria-hidden /> Upload document
                </Button>
              </div>
            </div>
          </Panel>
        )}
      </div>
    </>
  );
}
