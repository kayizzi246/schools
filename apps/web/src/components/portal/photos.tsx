'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { FileText, ImagePlus, Rocket, Upload } from 'lucide-react';
import { UPLOAD_KINDS, label } from '@edu/shared';
import { SelectField, TextField } from '@/components/dashboard/fields';
import { ConfirmButton, Loading, PageHeader, Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert } from '@/components/forms';
import { Button, buttonVariants } from '@/components/ui/button';
import { ApiError, api } from '@/lib/api';
import { date } from '@/lib/format';
import { MB, uploadFile } from '@/lib/upload';
import { useApi } from '@/lib/use-api';
import { NeedsListing } from './pages';
import { UpgradeCard } from './plan-lock';
import { nextPlan } from './sales';
import { PhotoGallery, type UploadState } from './photo-gallery';
import { SchoolVideo } from './school-video';
import { base, type Kind } from './types';
import { useListing } from './use-listing';

const msg = (e: unknown) =>
  e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong';

export function PortalPhotos({ kind }: { kind: Kind }) {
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
  const locked = data.kind === 'school' && !data.planFeatures.video && !data.planFeatures.flier;

  const upload = async (files: FileList | File[]) => {
    setErr(null);
    setOk(null);
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (!list.length)
      return setErr(room <= 0 ? `Your plan allows ${data.photoLimit} photos.` : 'Choose image files.');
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
      <PageHeader
        title="Photos & documents"
        intro={`${photos.length} of ${data.photoLimit} photos on your plan. The first photo is the cover in search results.`}
        actions={
          room > 0 && data.planCode !== 'FEATURED' ? (
            <Link href={`${base(kind)}/plans`} className={buttonVariants({ variant: 'outline' })}>
              <Rocket className="size-4" aria-hidden /> Upgrade for more photos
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
            <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-[12px] border border-line bg-white p-1.5">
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
              {data.logoAi && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14.5px] text-muted">
                  <span>We made this logo clearer with AI. Please check that the words are still right.</span>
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

        <Panel
          title="Photos"
          actions={
            <span className="rounded-full bg-[#e6f4ea] px-3 py-1 text-[14.5px] font-bold text-[#14532d] tabular-nums">
              {photos.length} of {data.photoLimit}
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
            act={act}
          />
          {room <= 0 && data.planCode !== 'FEATURED' && (
            <UpgradeCard
              kind={kind}
              to={nextPlan(kind, data.planCode) ?? 'FEATURED'}
              title="Add more photos"
              className="mt-4"
            >
              Your plan has room for {data.photoLimit} photos and all are used. Upgrade to add more.
            </UpgradeCard>
          )}
        </Panel>

        {/* Flier and video come with the same plan: one card instead of two locked panels. */}
        {locked && (
          <UpgradeCard to="FEATURED" title="Show a video of your school and share your flier">
            Parents play your video on your school page and download your flier from it.
          </UpgradeCard>
        )}

        {data.kind === 'school' && !locked && (
          <Panel title="Flier / school profile">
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

        {data.kind === 'school' && !locked && (
          <Panel title="School video">
            <SchoolVideo data={data} reload={reload} act={act} />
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
      </div>
    </>
  );
}
