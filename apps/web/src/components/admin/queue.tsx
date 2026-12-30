'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  GraduationCap,
  HandCoins,
  LayoutGrid,
  PencilLine,
  School,
  Star,
} from 'lucide-react';
import { FACILITIES, categoryLabel, decisionSchema } from '@edu/shared';
import { RadioGroup, TextField } from '@/components/dashboard/fields';
import {
  Empty,
  Loading,
  LoadError,
  Meter,
  PageHeader,
  Panel,
  TableBox,
  Td,
  Th,
  useSuperLook,
} from '@/components/dashboard/ui';
import { SuperTabs } from '@/components/dashboard/super-tabs';
import { useAuth } from '@/components/auth-provider';
import { FormAlert, useSubmit } from '@/components/forms';
import {
  ActivitiesBlock,
  DownloadLink,
  FacilitiesGallery,
  FeesPivot,
  InfoTable,
  PersonnelGrid,
  ResultsBlock,
  SubjectsBlock,
} from '@/components/listing/school-sections';
import type { BursaryRow } from '@/components/portal/bursaries';
import type { InstitutionData, SchoolData } from '@/components/portal/types';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import { coverText } from '@/lib/bursary';
import { EMPTY, dateTime, label, labels, ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { DeleteButton, DeleteDialog } from './delete-listing';

type Kind = 'school' | 'institution' | 'material' | 'review' | 'change' | 'bursary';
interface QueueItem {
  kind: Kind;
  id: string;
  title: string;
  subtitle: string;
  label: string;
  submittedAt: string;
}
/** What can be deleted from the queue. An edit is only rejected: the page it belongs to stays as it is. */
const DELETE: Partial<Record<Kind, { path: string; title: string; text: string }>> = {
  school: {
    path: '/admin/schools',
    title: 'Delete this school?',
    text: 'Its page and everything on it go for good. This cannot be undone.',
  },
  institution: {
    path: '/admin/institutions',
    title: 'Delete this institution?',
    text: 'Its page, courses and everything on it go for good. This cannot be undone.',
  },
  material: {
    path: '/provider/materials',
    title: 'Delete this material?',
    text: 'It is no longer for sale. People who bought it keep it.',
  },
  review: {
    path: '/admin/queue/review',
    title: 'Delete this review?',
    text: 'It goes for good. The writer gets no message.',
  },
  bursary: {
    path: '/admin/queue/bursary',
    title: 'Delete this bursary?',
    text: 'It goes for good. The school gets no message; “Reject” sends one.',
  },
};
interface Counts {
  schools: number;
  institutions: number;
  materials: number;
  reviews: number;
  changes: number;
  bursaries: number;
  all: number;
}
const TABS = [
  ['all', 'All'],
  ['schools', 'Schools'],
  ['institutions', 'Institutions'],
  ['materials', 'Materials'],
  ['reviews', 'Reviews'],
  ['changes', 'Edits'],
  ['bursaries', 'Bursaries'],
] as const;
const ICONS = {
  all: LayoutGrid,
  schools: School,
  institutions: GraduationCap,
  materials: BookOpen,
  reviews: Star,
  changes: PencilLine,
  bursaries: HandCoins,
};

const waited = (d: string) => {
  const h = Math.floor((Date.now() - new Date(d).getTime()) / 36e5);
  return h < 1 ? 'just now' : h < 48 ? `${h} h` : `${Math.floor(h / 24)} days`;
};

export function AdminQueue() {
  const superLook = useSuperLook();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('all');
  const { data, error, loading, reload } = useApi<{ items: QueueItem[]; counts: Counts }>(
    `/admin/queue?type=${tab}`,
  );
  const isSuper = useAuth().user?.role === 'SUPER_ADMIN';
  const [gone, setGone] = useState<QueueItem | null>(null);
  const goneWords = gone && DELETE[gone.kind];
  return (
    <>
      <PageHeader
        title="Review queue"
        intro="Oldest first."
        actions={
          <Button variant="outline" onClick={() => void reload()}>
            Refresh
          </Button>
        }
      />
      {superLook ? (
        <SuperTabs
          label="Queue type"
          value={tab}
          onChange={setTab}
          tabs={TABS.map(([value, text]) => ({
            value,
            label: text,
            icon: ICONS[value],
            count: data?.counts[value],
          }))}
          panelId="queue-panel"
          className="mb-4"
        />
      ) : (
        <div
          tabIndex={0}
          className="mb-3 flex gap-1 overflow-x-auto border-b border-line"
          role="tablist"
          aria-label="Queue type"
        >
          {TABS.map(([key, text]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`min-h-11 shrink-0 border-b-2 px-3 font-semibold ${tab === key ? 'border-orange text-navy' : 'border-transparent text-muted hover:text-navy'}`}
            >
              {text}
              {data && <span className="ml-1 rounded-full bg-page px-2 text-xs">{data.counts[key]}</span>}
            </button>
          ))}
        </div>
      )}
      <div id="queue-panel" role="tabpanel" aria-label="Review queue">
        {loading && !data ? (
          <Loading />
        ) : error || !data ? (
          <LoadError error={error} retry={reload} />
        ) : data.items.length === 0 ? (
          <Panel>
            <Empty>Nothing waiting. 🎉</Empty>
          </Panel>
        ) : (
          <TableBox minWidth={640}>
            <thead>
              <tr>
                <Th>Item</Th>
                <Th>Type</Th>
                <Th>Waiting</Th>
                <Th>
                  <span className="sr-only">Open</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((i) => (
                <tr key={`${i.kind}-${i.id}`}>
                  <Td>
                    <p className="font-semibold">{i.title}</p>
                    <p className="text-xs text-muted">{i.subtitle}</p>
                  </Td>
                  <Td>
                    <Badge
                      tone={
                        i.label === 'Live'
                          ? 'green'
                          : i.kind === 'change'
                            ? 'blue'
                            : i.kind === 'review'
                              ? 'purple'
                              : 'amber'
                      }
                    >
                      {i.label}
                    </Badge>
                  </Td>
                  <Td className="whitespace-nowrap">{waited(i.submittedAt)}</Td>
                  <Td>
                    <span className="inline-flex items-center gap-2">
                      <Link
                        href={`/dashboard/admin/queue/${i.kind}/${i.id}`}
                        className={buttonVariants({ variant: 'outline', size: 'sm' })}
                      >
                        Review
                      </Link>
                      {isSuper && DELETE[i.kind] && (
                        <DeleteButton name={i.title} onClick={() => setGone(i)} />
                      )}
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        )}
      </div>
      {gone && goneWords && (
        <DeleteDialog
          path={`${goneWords.path}/${gone.id}`}
          title={goneWords.title}
          name={gone.title}
          note={gone.subtitle}
          text={goneWords.text}
          onClose={() => setGone(null)}
          onDeleted={() => {
            setGone(null);
            void reload();
          }}
        />
      )}
    </>
  );
}

// ───────────────────────── detail ─────────────────────────

interface MaterialItem {
  id: string;
  title: string;
  type: string;
  level: string;
  classLabel: string | null;
  curriculum: string;
  year: number | null;
  description: string | null;
  priceUGX: number;
  pages: number | null;
  fileMime: string | null;
  fileSize: number | null;
  subject: { name: string };
  provider: { displayName: string; type: string; user: { name: string; phone: string } };
  coverUrl: string | null;
  previewUrl: string | null;
  fileUrl: string | null;
}
interface ReviewItem {
  id: string;
  rating: number;
  comment: string | null;
  status: string;
  targetType: string;
  targetName: string;
  authorReviews: number;
  createdAt: string;
  user: { name: string; phone: string; createdAt: string };
}
interface BursaryItem extends BursaryRow {
  provider: { kind: 'school' | 'institution'; name: string; slug: string; status: string } | null;
}
interface ChangeItem {
  id: string;
  entity: string;
  entityId: string;
  section: string;
  sectionLabel: string;
  entityName: string;
  before: unknown;
  after: unknown;
  createdAt: string;
  submitter: { name: string; phone: string } | null;
  documentUrl: string | null;
  fileUrl: string | null;
}
type Detail =
  | { kind: 'school'; item: SchoolData; strength: { score: number; tips: string[] } }
  | { kind: 'institution'; item: InstitutionData; strength: { score: number; tips: string[] } }
  | { kind: 'material'; item: MaterialItem }
  | { kind: 'review'; item: ReviewItem }
  | { kind: 'change'; item: ChangeItem }
  | { kind: 'bursary'; item: BursaryItem };

export function QueueDetail({ kind, id }: { kind: Kind; id: string }) {
  const { data, error, loading, reload } = useApi<Detail>(`/admin/queue/${kind}/${id}`);
  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={reload} />;
  const title =
    data.kind === 'change'
      ? `${data.item.sectionLabel}: ${data.item.entityName}`
      : data.kind === 'review'
        ? `Review of ${data.item.targetName}`
        : data.kind === 'material' || data.kind === 'bursary'
          ? data.item.title
          : data.item.name;
  return (
    <>
      <Link
        href="/dashboard/admin/queue"
        className="mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-navy"
      >
        <ArrowLeft className="size-4" aria-hidden /> Queue
      </Link>
      <PageHeader title={title} />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-4">
          {(data.kind === 'school' || data.kind === 'institution') && <ListingView d={data} />}
          {data.kind === 'material' && <MaterialView m={data.item} />}
          {data.kind === 'review' && <ReviewView r={data.item} />}
          {data.kind === 'change' && <ChangeView c={data.item} />}
          {data.kind === 'bursary' && <BursaryView b={data.item} />}
        </div>
        <div className="space-y-4">
          <DecisionForm
            kind={kind}
            id={id}
            live={data.kind === 'review' && data.item.status === 'PUBLISHED'}
          />
          {(kind === 'school' || kind === 'institution') && <OwnerForm kind={kind} id={id} />}
        </div>
      </div>
    </>
  );
}

/** A bursary as parents will read it, plus the listing it belongs to (approve only real, clear offers). */
function BursaryView({ b }: { b: BursaryItem }) {
  return (
    <>
      <Panel title="Bursary">
        <Facts
          rows={[
            [
              'Offered by',
              b.provider ? (
                <>
                  <a
                    href={`/${b.provider.kind === 'school' ? 'schools' : 'institutions'}/${b.provider.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-navy underline"
                  >
                    {b.provider.name}
                  </a>{' '}
                  <Badge status={b.provider.status}>{label(b.provider.status)}</Badge>
                </>
              ) : (
                EMPTY
              ),
            ],
            ['Covers', coverText(b)],
            ['Levels', labels(b.levels)],
            ['Places', b.places ?? EMPTY],
            ['Apply by', b.deadline ?? 'Open all year'],
            ['Status', label(b.status)],
          ]}
        />
        {b.provider && b.provider.status !== 'VERIFIED' && (
          <p className="mt-3 text-sm text-warn">
            The listing is not verified yet: the bursary will only show once the listing is live.
          </p>
        )}
      </Panel>
      <Panel title="Who can apply">
        <p className="text-sm whitespace-pre-line">{b.eligibility}</p>
      </Panel>
      <Panel title="How to apply">
        <p className="text-sm whitespace-pre-line">{b.howToApply}</p>
      </Panel>
    </>
  );
}

function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-3 gap-y-2 text-sm sm:grid-cols-[180px_1fr]">
      {rows
        .filter(([, v]) => v !== null && v !== undefined && v !== '')
        .map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
    </dl>
  );
}

const show = (v: unknown): React.ReactNode => {
  if (v === null || v === undefined || v === '') return EMPTY;
  if (Array.isArray(v))
    return v.length && typeof v[0] !== 'object' ? labels(v as string[]) : `${v.length} items`;
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return String(v);
};

const num = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === '' ? null : Number(v);
const list = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
const text = (v: unknown) => (typeof v === 'string' && v ? v : null);

/** School review in the order of the school page template, so the moderator checks what parents will see. */
function SchoolReview({ d, s }: { d: Extract<Detail, { kind: 'school' }>; s: SchoolData }) {
  const p = s.profile;
  const subjects = [
    {
      title: list(p.levels).includes('O_LEVEL') ? 'O-Level subjects' : 'Subjects',
      items: list(p.subjectsOLevel),
    },
    {
      title: 'A-Level Sciences',
      items: list(p.combinationsALevel).filter((c) => !list(p.combinationsArts).includes(c)),
    },
    { title: 'A-Level Arts', items: list(p.combinationsArts) },
    { title: 'Vocational subjects', items: list(p.vocationalSubjects) },
  ];
  const fees = s.fees.length ? s.fees : (s.pendingFees?.fees ?? []);
  return (
    <>
      <Panel title="1. School information">
        <div className="mb-3 max-w-sm">
          <Meter value={d.strength.score} label="Profile strength" />
          <p className="mt-1 text-xs text-muted">Profile strength {d.strength.score}%</p>
        </div>
        <InfoTable
          rows={[
            ['School ID', String(s.schoolNo)],
            ['Name', text(p.name)],
            ['Type', p.type ? label(String(p.type)) : labels(list(p.levels)) || null],
            ['Category', categoryLabel(String(p.gender), String(p.boardingType))],
            ['Faith', p.religion ? label(String(p.religion)) : null],
            ['Curriculum', list(p.curricula).length ? labels(list(p.curricula)) : null],
            ['District', p.districtSlug ? label(String(p.districtSlug)) : null],
            ['Ownership', p.ownership ? label(String(p.ownership)) : null],
            ['Country', label(String(p.country))],
            ['Bursaries', text(p.bursariesNote)],
            ['UNEB centre', text(p.unebCentre)],
            ['UNEB centre number', text(p.unebCentreNo)],
            ['UNEB ranking', text(p.unebRanking)],
            ['Combination type', p.combType ? label(String(p.combType)) : null],
            ['Vocational status', p.vocationalStatus ? label(String(p.vocationalStatus)) : null],
            [
              'Facilities',
              [
                ...list(p.facilities).map((x) => FACILITIES.find((y) => y.slug === x)?.name ?? label(x)),
                ...list(p.otherFacilities),
              ].join(', ') || null,
            ],
            ['Address', text(p.address)],
            ['School email', text(p.email)],
            ['School website', text(p.website)],
            ['Head teacher’s phone', text(p.phone)],
            ['Other phones', list(p.otherPhones).join(', ') || null],
            ['Bursar’s phone (private)', text(p.bursarPhone)],
            ['Director’s phone (private)', text(p.directorPhone)],
            ['WhatsApp', text(p.whatsapp)],
            ['Map pin', p.lat && p.lng ? `${String(p.lat)}, ${String(p.lng)}` : null],
            [
              'School profile',
              s.profileDoc ? <DownloadLink href={s.profileDoc.url} name={s.profileDoc.name} /> : null,
            ],
          ]}
        />
      </Panel>
      <Panel title={`2. Photos (${s.photos.length})`}>
        <FacilitiesGallery
          facilities={[]}
          photos={s.photos.map((x) => ({
            ...x,
            facilitySlug: FACILITIES.find((f) => f.slug === x.facilitySlug)?.name ?? 'Photo',
          }))}
        />
      </Panel>
      <Panel title={`3. Personnel (${s.personnel.length})`}>
        {s.personnel.length ? <PersonnelGrid people={s.personnel} /> : <Empty>No personnel added.</Empty>}
      </Panel>
      <Panel title="4. Subjects and UNEB performance">
        {subjects.some((r) => r.items.length) ? (
          <SubjectsBlock rows={subjects} />
        ) : (
          <Empty>No subjects listed.</Empty>
        )}
        <div className="mt-3">
          {s.results.length ? (
            <ResultsBlock
              results={s.results.map((r) => ({
                exam: r.exam,
                year: Number(r.year),
                candidates: num(r.candidates),
                firstGrades: Number(r.firstGrades),
              }))}
            />
          ) : (
            <Empty>No UNEB results entered.</Empty>
          )}
        </div>
      </Panel>
      <Panel title={`5. Co-curricular activities (${s.activities.length})`}>
        {s.activities.length ? (
          <ActivitiesBlock items={s.activities.map((a) => ({ ...a, feeUGX: num(a.feeUGX) }))} />
        ) : (
          <Empty>No activities added.</Empty>
        )}
      </Panel>
      <Panel title={`6. School fees${s.feesYear ? ` (${s.feesYear})` : ''}`}>
        {fees.length === 0 ? (
          <Empty>No fees entered.</Empty>
        ) : (
          <FeesPivot
            fees={fees.map((r) => ({
              classLabel: r.classLabel,
              boardingType: r.boardingType,
              tuitionUGX: Number(r.tuitionUGX),
              requirementsUGX: num(r.requirementsUGX),
            }))}
            year={s.feesYear ?? s.pendingFees?.year ?? null}
            requirements
          />
        )}
      </Panel>
      <Panel title={`7. Applications (${s.admissions.length} open)`}>
        {s.admissions.length === 0 ? (
          <Empty>No admissions open. Parents can still send a message.</Empty>
        ) : (
          <ul className="space-y-1 text-sm">
            {s.admissions.map((a, i) => (
              <li key={i}>
                <strong>{a.classLabel}</strong> ({a.year})
                {a.placesLeft !== null && a.placesLeft !== '' ? ` · ${String(a.placesLeft)} places` : ''}
                {a.requirements ? ` · ${a.requirements}` : ''}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

function ListingView({ d }: { d: Extract<Detail, { kind: 'school' | 'institution' }> }) {
  const s = d.item;
  if (s.kind === 'school' && d.kind === 'school')
    return (
      <>
        <SchoolReview d={d} s={s} />
        <ListingDocs s={s} />
        <ListingAccount s={s} />
      </>
    );
  const p = s.profile;
  return (
    <>
      <Panel title="Profile">
        <div className="mb-3 max-w-sm">
          <Meter value={d.strength.score} label="Profile strength" />
          <p className="mt-1 text-xs text-muted">Profile strength {d.strength.score}%</p>
        </div>
        <Facts
          rows={Object.entries(p).map(([k, v]) => [
            label(k.replace(/([A-Z])/g, '_$1').toUpperCase()),
            show(v),
          ])}
        />
      </Panel>
      <Panel title={`Photos (${s.photos.length})`}>
        {s.photos.length === 0 ? (
          <Empty>No photos.</Empty>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {s.photos.map((ph) => (
              <a key={ph.id} href={ph.url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- thumbnails already sized by the image worker */}
                <img
                  src={ph.thumb}
                  alt={ph.caption ?? ''}
                  className="aspect-[4/3] w-full rounded-md object-cover"
                />
              </a>
            ))}
          </div>
        )}
      </Panel>
      <ListingDocs s={s} />
      {s.kind === 'institution' && (
        <Panel title={`Programmes (${s.programmes.length})`}>
          <ul className="space-y-1 text-sm">
            {s.programmes.map((pr) => (
              <li key={pr.id}>
                {pr.name}: {label(pr.awardLevel)}, {ugx(pr.tuitionPerSemesterUGX)}/semester
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <ListingAccount s={s} />
    </>
  );
}

function ListingDocs({ s }: { s: SchoolData | InstitutionData }) {
  return (
    <Panel title="Documents">
      {s.documents.length === 0 ? (
        <p className="text-sm text-bad">No registration documents uploaded. Ask for them before approving.</p>
      ) : (
        <ul className="space-y-2">
          {s.documents.map((doc) => (
            <li key={doc.id}>
              <a
                href={doc.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy underline"
              >
                {label(doc.kind)}: {doc.name} <ExternalLink className="size-4" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ListingAccount({ s }: { s: SchoolData | InstitutionData }) {
  return (
    <Panel title="Account">
      <Facts
        rows={s.staff.map((st) => [st.role === 'OWNER' ? 'Owner' : 'Staff', `${st.name} · ${st.phone}`])}
      />
    </Panel>
  );
}

function FeesTable({
  rows,
}: {
  rows: {
    classLabel: string;
    boardingType: string;
    tuitionUGX: number | string;
    requirementsUGX: number | string | null;
  }[];
}) {
  return (
    <TableBox minWidth={420}>
      <thead>
        <tr>
          <Th>Class</Th>
          <Th>Day / boarding</Th>
          <Th>Tuition per term</Th>
          <Th>Requirements</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            <Td>{r.classLabel}</Td>
            <Td>{label(r.boardingType)}</Td>
            <Td>{ugx(Number(r.tuitionUGX))}</Td>
            <Td>{r.requirementsUGX ? ugx(Number(r.requirementsUGX)) : EMPTY}</Td>
          </tr>
        ))}
      </tbody>
    </TableBox>
  );
}

function MaterialView({ m }: { m: MaterialItem }) {
  return (
    <Panel title="Material">
      <div className="flex flex-col gap-3 sm:flex-row">
        {m.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- storage URLs already sized by the image worker / short-lived signed URLs
          <img src={m.coverUrl} alt="" className="h-40 w-32 rounded-md border border-line object-cover" />
        )}
        <Facts
          rows={[
            ['Provider', `${m.provider.displayName} (${label(m.provider.type)}) · ${m.provider.user.phone}`],
            ['Type', label(m.type)],
            [
              'Level · subject',
              `${label(m.level)} · ${m.subject.name}${m.classLabel ? ` · ${m.classLabel}` : ''}`,
            ],
            ['Curriculum · year', `${m.curriculum}${m.year ? ` · ${m.year}` : ''}`],
            ['Price', m.priceUGX ? ugx(m.priceUGX) : 'Free'],
            [
              'File',
              m.fileMime
                ? `${m.fileMime === 'video/mp4' ? 'Video' : 'PDF'}${m.fileSize ? `, ${(m.fileSize / 1048576).toFixed(1)} MB` : ''}${m.pages ? `, ${m.pages} pages` : ''}`
                : 'No file',
            ],
            [
              'Description',
              <span key="d" className="whitespace-pre-line">
                {m.description}
              </span>,
            ],
          ]}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        {m.fileUrl && (
          <a
            href={m.fileUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy underline"
          >
            Open full file <ExternalLink className="size-4" aria-hidden />
          </a>
        )}
        {m.previewUrl && (
          <a
            href={m.previewUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy underline"
          >
            Open public preview <ExternalLink className="size-4" aria-hidden />
          </a>
        )}
      </div>
      <p className="mt-3 text-sm text-muted">
        Check: correct level and subject, no copyrighted UNEB marking guides sold without rights, readable,
        not a duplicate.
      </p>
    </Panel>
  );
}

function ReviewView({ r }: { r: ReviewItem }) {
  return (
    <Panel title="Review">
      <p role="img" className="text-lg" aria-label={`${r.rating} out of 5 stars`}>
        {'★'.repeat(r.rating)}
        <span className="text-line">{'★'.repeat(5 - r.rating)}</span>
      </p>
      <p className="mt-1 whitespace-pre-line">{r.comment ?? 'No comment, only stars.'}</p>
      <div className="mt-3">
        <Facts
          rows={[
            ['About', `${r.targetName} (${label(r.targetType)})`],
            ['Written by', `${r.user.name} · ${r.user.phone}`],
            ['Member since', dateTime(r.user.createdAt)],
            ['Reviews by this user', r.authorReviews],
            ['Submitted', dateTime(r.createdAt)],
          ]}
        />
      </div>
      <p className="mt-3 text-sm text-muted">
        Reviews go live by themselves, without bad words. Take one down if it contains insults, personal data,
        adverts or is clearly not from a real parent/student.
      </p>
    </Panel>
  );
}

function ChangeView({ c }: { c: ChangeItem }) {
  const before = (c.before ?? {}) as Record<string, unknown>;
  const after = (c.after ?? {}) as Record<string, unknown>;
  const isFees = c.section === 'fees';
  return (
    <Panel title="Before and after">
      <p className="mb-3 text-sm text-muted">
        Submitted {dateTime(c.createdAt)}
        {c.submitter ? ` by ${c.submitter.name} (${c.submitter.phone})` : ''}. The live version stays visible
        until you approve.
      </p>
      {isFees ? (
        <div className="grid gap-3 xl:grid-cols-2">
          <div>
            <h3 className="mb-2 text-[16px] font-semibold">
              Live now {before.year ? `(${String(before.year)})` : ''}
            </h3>
            <FeesTable rows={(before.fees as never[]) ?? []} />
          </div>
          <div>
            <h3 className="mb-2 text-[16px] font-semibold">
              Proposed {after.year ? `(${String(after.year)})` : ''}
            </h3>
            <FeesTable rows={(after.fees as never[]) ?? []} />
          </div>
        </div>
      ) : (
        <TableBox minWidth={520}>
          <thead>
            <tr>
              <Th>Field</Th>
              <Th>Live now</Th>
              <Th>Proposed</Th>
            </tr>
          </thead>
          <tbody>
            {[...new Set([...Object.keys(after), ...Object.keys(before)])].map((k) => {
              const changed = JSON.stringify(before[k]) !== JSON.stringify(after[k]);
              return (
                <tr key={k} className={changed ? 'bg-warn-bg/60' : undefined}>
                  <Td className="font-semibold">{k}</Td>
                  <Td className="max-w-xs break-words">{show(before[k])}</Td>
                  <Td className="max-w-xs break-words">
                    {show(after[k])}
                    {changed && <span className="sr-only"> (changed)</span>}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </TableBox>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        {c.documentUrl && (
          <a
            href={c.documentUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy underline"
          >
            Open document <ExternalLink className="size-4" aria-hidden />
          </a>
        )}
        {c.fileUrl && (
          <a
            href={c.fileUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy underline"
          >
            Open new file <ExternalLink className="size-4" aria-hidden />
          </a>
        )}
      </div>
    </Panel>
  );
}

function DecisionForm({ kind, id, live = false }: { kind: Kind; id: string; live?: boolean }) {
  const router = useRouter();
  const [decision, setDecision] = useState<'approve' | 'reject' | 'changes'>(live ? 'reject' : 'approve');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | undefined>();
  const { pending, error, run } = useSubmit();
  const options = [
    ...(live ? [] : [{ value: 'approve', label: kind === 'review' ? 'Publish' : 'Approve' }]),
    ...(kind === 'school' || kind === 'institution' || kind === 'material' || kind === 'bursary'
      ? [{ value: 'changes', label: 'Ask for changes' }]
      : []),
    { value: 'reject', label: live ? 'Take it down' : 'Reject' },
  ];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = decisionSchema.safeParse({ decision, reason: reason.trim() || undefined });
    if (!check.success) return setErr(check.error.issues[0]?.message);
    setErr(undefined);
    const ok = await run(() =>
      api(`/admin/queue/${kind}/${id}/decision`, { method: 'POST', json: check.data }),
    );
    if (ok) router.push('/dashboard/admin/queue');
  };

  return (
    <Panel title="Decision" className="h-fit lg:sticky lg:top-4">
      <form onSubmit={submit} className="space-y-3" noValidate>
        <FormAlert>{error}</FormAlert>
        <RadioGroup
          legend="Your decision"
          options={options}
          value={decision}
          onChange={(v) => setDecision(v as typeof decision)}
        />
        <TextField
          label={decision === 'approve' ? 'Note (optional)' : 'Reason (sent to the owner)'}
          multiline
          rows={4}
          value={reason}
          onChange={setReason}
          error={err}
          placeholder={
            decision === 'approve' ? '' : 'e.g. Please upload your UNEB centre registration certificate.'
          }
        />
        <Button
          type="submit"
          className="w-full"
          variant={decision === 'reject' ? 'danger' : decision === 'approve' ? 'primary' : 'navy'}
          disabled={pending}
        >
          {pending
            ? 'Saving…'
            : decision === 'approve'
              ? 'Approve'
              : decision === 'changes'
                ? 'Send back for changes'
                : live
                  ? 'Take it down'
                  : 'Reject'}
        </Button>
        <p className="text-xs text-muted">
          The owner gets an SMS/email with your decision. Every decision is recorded in the audit log.
        </p>
      </form>
    </Panel>
  );
}

/** Super admin: link the owner's account to a listing that has none (bulk-imported listings). */
export function OwnerForm({ kind, id }: { kind: 'school' | 'institution'; id: string }) {
  const { user } = useAuth();
  const [phone, setPhone] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const { pending, error, run } = useSubmit();
  if (user?.role !== 'SUPER_ADMIN') return null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await run(() =>
      api<{ owner: { name: string } }>(`/admin/listings/${kind}/${id}/owner`, {
        method: 'POST',
        json: { phone },
      }),
    );
    if (r) setDone(`${r.owner.name} now manages this ${kind}.`);
  };
  return (
    <section className="rounded-[12px] border border-line bg-white p-4" aria-labelledby="owner-title">
      <h2 id="owner-title" className="text-[16.5px] font-semibold">
        Owner account
      </h2>
      <p className="mt-1 text-sm text-muted">
        For imported listings: the owner registers as a {kind} account first, then enter their phone here.
        Call that number first, to be sure it is really the owner who registered it.
      </p>
      <form onSubmit={submit} className="mt-3 space-y-3" noValidate>
        <FormAlert>{error}</FormAlert>
        {done && <FormAlert tone="success">{done}</FormAlert>}
        <TextField
          label="Owner's phone"
          value={phone}
          onChange={setPhone}
          type="tel"
          placeholder="07XX XXX XXX"
        />
        <Button type="submit" variant="outline" className="w-full" disabled={pending || !phone.trim()}>
          {pending ? 'Linking…' : 'Link owner'}
        </Button>
      </form>
    </section>
  );
}
