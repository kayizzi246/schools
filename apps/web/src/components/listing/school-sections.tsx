import {
  BadgeCheck,
  BedDouble,
  BookOpen,
  Calendar,
  Church,
  Globe,
  GraduationCap,
  Landmark,
  MapPin,
  Users,
  type LucideIcon,
  Check,
  Clock,
  Download,
  FileText,
  Mail,
  Phone,
  Send,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserRound,
} from 'lucide-react';
import { label } from '@edu/shared';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { EMPTY, date, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Building blocks for the school page sections (layout from the school page template, 2026-12). */

export type SchoolPhoto = {
  url: string;
  thumb: string;
  caption: string | null;
  facilitySlug?: string | null;
};
export type Person = { name: string; title: string; caption: string | null; photoUrl: string | null };
export type Activity = { kind: 'ACTIVITY' | 'GAME'; name: string; feeUGX: number | null };
export type ExamResult = {
  exam: 'PLE' | 'UCE' | 'UACE';
  year: number;
  candidates: number | null;
  firstGrades: number;
};
export type Fee = {
  classLabel: string;
  boardingType: string;
  tuitionUGX: number;
  requirementsUGX: number | null;
};
export type Admission = {
  classLabel: string;
  requirements: string | null;
  interviewDate: string | null;
  reportingDate: string | null;
  placesLeft: number | null;
  year: number;
};

const box = 'rounded-[12px] bg-white';

// ───────────────────────── 1. School information ─────────────────────────

/** Label / value table like the template's top-right block; values may be links. */
export function InfoTable({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className={cn(box, 'grid overflow-hidden sm:grid-cols-2')}>
      {rows.map(([k, v], i) => (
        <div
          key={k}
          className={cn(
            'grid grid-cols-[140px_minmax(0,1fr)] gap-3 border-line px-4 py-3 text-[14px]',
            i > 0 && 'border-t',
            i === 1 && 'sm:border-t-0',
            i % 2 === 1 && 'sm:border-l',
          )}
        >
          <dt className="font-medium text-muted">{k}</dt>
          <dd className="min-w-0 font-semibold break-words text-ink">{v || EMPTY}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface SchoolInfo {
  address: string | null;
  district: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  type: string;
  curriculum: string | null;
  ownership: string | null;
  category: string;
  gender: string;
  religion: string | null;
  founded: number | null;
  students: number | null;
  registrationNo: string | null;
  profileDoc: { name: string; url: string } | null;
}

/** Contact tiles (address, phone, email, website), each one a link. Shown low on the profile, by Location. */
export function SchoolContact({
  info,
}: {
  info: Pick<SchoolInfo, 'address' | 'district' | 'phone' | 'email' | 'website'>;
}) {
  return (
    <div className={cn(box, 'overflow-hidden')}>
      <ContactList info={info} />
    </div>
  );
}

/**
 * "School information" card: key facts as icon tiles and, when the school uploaded one, a download bar for its
 * profile PDF; the contact tiles too unless `contact` is false. Facts not given are left out instead of "Not given".
 */
export function SchoolInfoCard({ info, contact = true }: { info: SchoolInfo; contact?: boolean }) {
  return (
    <div className={cn(box, 'overflow-hidden')}>
      {contact && <ContactList info={info} />}
      <SchoolFacts info={info} />
    </div>
  );
}

function ContactList({
  info,
}: {
  info: Pick<SchoolInfo, 'address' | 'district' | 'phone' | 'email' | 'website'>;
}) {
  const site = info.website?.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const contacts: { icon: LucideIcon; label: string; value: string; href?: string; external?: boolean }[] = [
    {
      icon: MapPin,
      label: 'Address',
      value: [info.address, info.address?.includes(info.district) ? null : info.district, 'Uganda']
        .filter(Boolean)
        .join(', '),
    },
    ...(info.phone
      ? [{ icon: Phone, label: 'Phone', value: info.phone, href: `tel:${info.phone.replace(/\s/g, '')}` }]
      : []),
    ...(info.email ? [{ icon: Mail, label: 'Email', value: info.email, href: `mailto:${info.email}` }] : []),
    ...(info.website && site
      ? [{ icon: Globe, label: 'Website', value: site, href: info.website, external: true }]
      : []),
  ];
  return (
    <ul className="grid sm:grid-cols-2" aria-label="Contact">
      {contacts.map((c) => {
        const body = (
          <>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-orange/15 text-orange-text">
              <c.icon className="size-[18px]" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[11.5px] font-semibold tracking-wide text-muted uppercase">
                {c.label}
              </span>
              <span
                className={cn(
                  'block truncate text-[14.5px] font-bold',
                  c.href ? 'text-navy group-hover:underline' : 'text-ink',
                )}
                title={c.value}
              >
                {c.value}
              </span>
            </span>
          </>
        );
        return (
          <li key={c.label} className="bg-white">
            {c.href ? (
              <a
                href={c.href}
                {...(c.external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}
                className="group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-page"
              >
                {body}
              </a>
            ) : (
              <div className="flex min-h-16 items-center gap-3 px-4 py-3">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function SchoolFacts({ info }: { info: SchoolInfo }) {
  const facts: [LucideIcon, string, string | null][] = [
    [GraduationCap, 'Type', info.type],
    [BookOpen, 'Curriculum', info.curriculum],
    [BedDouble, 'Category', info.category],
    [Users, 'Gender', info.gender],
    [Landmark, 'Ownership', info.ownership],
    [Church, 'Religious leaning', info.religion],
    [Calendar, 'Founded', info.founded ? String(info.founded) : null],
    [UserRound, 'Students', info.students ? info.students.toLocaleString() : null],
    [BadgeCheck, 'Registration no.', info.registrationNo],
  ];
  const shown = facts.filter(([, , v]) => v);
  return (
    <>
      {/* Key facts */}
      <div className="bg-[#fafbfd] p-4">
        <h3 className="mb-3 text-[12px] font-bold tracking-[0.08em] text-muted uppercase">Key facts</h3>
        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {shown.map(([Icon, k, v]) => (
            <div
              key={k}
              className="flex flex-col items-start gap-1.5 rounded-[12px] bg-white p-3 sm:flex-row sm:gap-2.5"
            >
              <Icon className="mt-0.5 size-[18px] shrink-0 text-navy/70" aria-hidden />
              <div className="min-w-0">
                <dt className="text-[12px] text-muted">{k}</dt>
                <dd className="text-[14px] leading-snug font-bold break-words text-ink">{v}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>

      {/* School profile PDF */}
      {info.profileDoc && (
        <div className="flex flex-wrap items-center gap-3 bg-white px-4 py-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-bad-bg text-bad">
            <FileText className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold text-ink">School profile</p>
            <p className="truncate text-[12.5px] text-muted">{info.profileDoc.name} · PDF</p>
          </div>
          <a
            href={info.profileDoc.url}
            target="_blank"
            rel="noopener"
            className={cn(buttonVariants({ variant: 'outline' }), 'gap-1.5')}
          >
            <Download className="size-4" aria-hidden /> Download
          </a>
        </div>
      )}
    </>
  );
}

export const contactLink = (kind: 'tel' | 'mailto', value: string) => (
  <a
    href={`${kind}:${value.replace(/\s/g, '')}`}
    className="inline-flex items-center gap-1.5 text-navy hover:underline"
  >
    {kind === 'tel' ? <Phone className="size-3.5" aria-hidden /> : <Mail className="size-3.5" aria-hidden />}
    {value}
  </a>
);

export function DownloadLink({ href, name }: { href: string; name: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="inline-flex items-center gap-1.5 font-bold text-navy hover:underline"
    >
      <Download className="size-4" aria-hidden /> Download <span className="sr-only">{name}</span>
      <span className="font-medium text-muted">(PDF)</span>
    </a>
  );
}

// ───────────────────────── 2. Facilities ─────────────────────────

/**
 * Facilities with a photo get a photo card (photo, facility name, caption); the others are listed with a tick,
 * so a facility without a photo (e.g. school bus) still shows.
 */
export function FacilitiesGallery({
  facilities,
  photos,
}: {
  facilities: { slug: string; name: string }[];
  photos: SchoolPhoto[];
}) {
  const names = new Map(facilities.map((f) => [f.slug, f.name]));
  const shown = photos.filter((p) => p.facilitySlug);
  const withPhoto = new Set(shown.map((p) => p.facilitySlug));
  const rest = facilities.filter((f) => !withPhoto.has(f.slug));
  if (!shown.length && !rest.length) return <p className="text-muted">Not listed yet.</p>;
  return (
    <div className="space-y-4">
      {shown.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <li key={p.url} className={cn(box, 'overflow-hidden')}>
              <a href={p.url} target="_blank" rel="noopener" className="block aspect-[4/3] bg-page">
                {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs, already resized */}
                <img
                  src={p.thumb}
                  alt={p.caption ?? names.get(p.facilitySlug!) ?? 'Facility'}
                  className="size-full object-cover"
                  loading="lazy"
                />
              </a>
              <div className="p-3">
                <p className="inline-flex items-center gap-1.5 text-[14px] font-bold text-ink">
                  <Check className="size-4 text-ok" aria-hidden />
                  {names.get(p.facilitySlug!) ?? label(p.facilitySlug!)}
                </p>
                {p.caption && <p className="mt-0.5 text-[13px] text-muted">{p.caption}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Other facilities">
          {rest.map((f) => (
            <li
              key={f.slug}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-semibold text-ink"
            >
              <Check className="size-3.5 text-ok" aria-hidden />
              {f.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ───────────────────────── 3. Personnel ─────────────────────────

export function PersonnelGrid({ people }: { people: Person[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {people.map((p) => (
        <li key={`${p.name}-${p.title}`} className={cn(box, 'flex gap-3 p-4')}>
          <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-page">
            {p.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- storage URL
              <img src={p.photoUrl} alt={p.name} className="size-full object-cover" loading="lazy" />
            ) : (
              <UserRound className="size-7 text-muted" aria-hidden />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-ink">{p.name}</p>
            <p className="text-[13px] font-semibold text-orange-text">{p.title}</p>
            {p.caption && <p className="mt-1 text-[13px] leading-snug text-muted">{p.caption}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

// ───────────────────────── Subjects & combinations ─────────────────────────

export function SubjectsBlock({ rows }: { rows: { title: string; items: string[]; note?: string }[] }) {
  return (
    <div className={cn(box, 'divide-y divide-line')}>
      {rows
        .filter((r) => r.items.length)
        .map((r) => (
          <div key={r.title} className="grid gap-2 px-4 py-3 sm:grid-cols-[180px_minmax(0,1fr)]">
            <p className="text-[14px] font-medium text-muted">
              {r.title}
              {r.note && <span className="block text-[12px]">{r.note}</span>}
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {r.items.map((x) => (
                <li key={x} className="rounded-full bg-page px-2.5 py-1 text-[13px] font-semibold text-ink">
                  {x}
                </li>
              ))}
            </ul>
          </div>
        ))}
    </div>
  );
}

// ───────────────────────── 4. UNEB performance ─────────────────────────

const EXAM_NAME: Record<ExamResult['exam'], string> = {
  PLE: 'PLE (Primary Leaving)',
  UCE: 'UCE (O-Level)',
  UACE: 'UACE (A-Level)',
};
const FIRST: Record<ExamResult['exam'], string> = {
  PLE: 'Division 1',
  UCE: 'First grades',
  UACE: 'First grades',
};

/** Per exam: the latest years with candidates, first grades and the share; a trend arrow against the year before. */
export function ResultsBlock({ results }: { results: ExamResult[] }) {
  const exams = (['PLE', 'UCE', 'UACE'] as const).filter((e) => results.some((r) => r.exam === e));
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {exams.map((exam) => {
        const rows = results.filter((r) => r.exam === exam).sort((a, b) => b.year - a.year);
        return (
          <div key={exam} className={cn(box, 'overflow-hidden')}>
            <p className="flex items-center gap-2 bg-[#f7f9fc] px-4 py-2.5 text-[14px] font-bold text-navy">
              <Trophy className="size-4 text-orange" aria-hidden /> {EXAM_NAME[exam]}
            </p>
            <table className="w-full text-left text-[14px]">
              <thead>
                <tr className="text-[12px] text-muted">
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Year
                  </th>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    {FIRST[exam]}
                  </th>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Candidates
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const prev = rows[i + 1];
                  const pct = r.candidates ? Math.round((r.firstGrades / r.candidates) * 100) : null;
                  return (
                    <tr key={r.year} className="border-t border-line">
                      <th scope="row" className="px-4 py-2.5 font-semibold">
                        {r.year}
                      </th>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center gap-1.5 font-extrabold text-ink">
                          {r.firstGrades}
                          {pct !== null && <span className="font-medium text-muted">({pct}%)</span>}
                          {prev && r.firstGrades !== prev.firstGrades && (
                            <span
                              className={cn(
                                'inline-flex items-center',
                                r.firstGrades > prev.firstGrades ? 'text-ok' : 'text-bad',
                              )}
                            >
                              {r.firstGrades > prev.firstGrades ? (
                                <TrendingUp className="size-4" aria-hidden />
                              ) : (
                                <TrendingDown className="size-4" aria-hidden />
                              )}
                              <span className="sr-only">
                                {r.firstGrades > prev.firstGrades ? 'up' : 'down'} from {prev.year}
                              </span>
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-muted">{r.candidates ?? EMPTY}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

// ───────────────────────── 5. Co-curricular activities ─────────────────────────

export function ActivitiesBlock({ items }: { items: Activity[] }) {
  const acts = items.filter((a) => a.kind === 'ACTIVITY');
  const games = items.filter((a) => a.kind === 'GAME');
  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      {acts.length > 0 && (
        <div className={cn(box, 'overflow-hidden')}>
          <table className="w-full text-left text-[14px]">
            <thead className="bg-[#f7f9fc] text-[12px] text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Activity
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                  Fee per term
                </th>
              </tr>
            </thead>
            <tbody>
              {acts.map((a) => (
                <tr key={a.name} className="border-t border-line">
                  <th scope="row" className="px-4 py-2.5 font-semibold">
                    {a.name}
                  </th>
                  <td className="px-4 py-2.5 text-right">
                    {a.feeUGX ? (
                      <strong className="whitespace-nowrap">{ugx(a.feeUGX)}</strong>
                    ) : (
                      <Badge tone="green">Free</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {games.length > 0 && (
        <div className={cn(box, 'p-4')}>
          <p className="text-[12px] font-semibold tracking-wide text-muted uppercase">Games</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {games.map((g) => (
              <li key={g.name} className="rounded-full bg-ok-bg px-3 py-1 text-[13px] font-semibold text-ok">
                {g.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── 6. School fees ─────────────────────────

/** "Senior 1 – Senior 2" → "S1 – S2", "Primary 7" → "P7". */
export const shortClass = (c: string) => c.replace(/\bSenior\s+/g, 'S').replace(/\bPrimary\s+/g, 'P');

/**
 * Fees per class with Day and Boarding side by side (the template's fee table). The public page shows tuition
 * only; the admin check passes `requirements` to see the requirements cost too.
 */
export function FeesPivot({
  fees,
  year,
  requirements = false,
}: {
  fees: Fee[];
  year: number | null;
  requirements?: boolean;
}) {
  if (!fees.length)
    return (
      <p className="rounded-[12px] bg-white px-4 py-5 text-muted">
        This school has not published its fees yet. Send them a message to ask.
      </p>
    );
  const classes = [...new Set(fees.map((f) => f.classLabel))];
  const cols = (['DAY', 'BOARDING'] as const).filter((t) => fees.some((f) => f.boardingType === t));
  const cell = (c: string, t: string) => fees.find((f) => f.classLabel === c && f.boardingType === t);
  const anyReq = requirements && fees.some((f) => f.requirementsUGX);
  const low = Math.min(...fees.map((f) => f.tuitionUGX));
  const high = Math.max(...fees.map((f) => f.tuitionUGX));
  return (
    <div className={cn(box, 'overflow-hidden')}>
      {/* Range at a glance */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-line px-4 py-4 sm:px-5">
        <div>
          <p className="text-[12px] font-semibold tracking-wide text-muted uppercase">Tuition per term</p>
          <p className="font-display text-[22px] leading-tight font-extrabold text-navy tabular-nums">
            {low === high ? ugx(low) : `${ugx(low)} – ${high.toLocaleString()}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {year && <Badge tone="green">{year} fees</Badge>}
          {cols.map((t) => (
            <Badge key={t} tone="grey">
              {label(t)}
            </Badge>
          ))}
        </div>
      </div>

      <div tabIndex={0} className="overflow-x-auto" aria-label="Fees per class">
        <table className="w-full min-w-[300px] text-left text-[14px] tabular-nums">
          <thead>
            <tr className="text-[12px] tracking-wide text-muted uppercase">
              <th scope="col" className="px-4 pt-3 pb-2 font-semibold sm:px-5">
                Class
              </th>
              {cols.map((t) => (
                <th key={t} scope="col" className="px-4 pt-3 pb-2 text-right font-semibold sm:px-5">
                  {label(t)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {classes.map((c) => (
              <tr key={c} className="border-t border-line transition-colors hover:bg-[#fafbfd]">
                <th scope="row" className="px-4 py-3.5 font-semibold text-ink sm:px-5">
                  {shortClass(c)}
                </th>
                {cols.map((t) => {
                  const f = cell(c, t);
                  return (
                    <td key={t} className="px-4 py-3.5 text-right align-top sm:px-5">
                      {f ? (
                        <>
                          <span className="block font-bold whitespace-nowrap text-ink">
                            {f.tuitionUGX.toLocaleString()}
                          </span>
                          {requirements && f.requirementsUGX ? (
                            <span className="block text-[12px] whitespace-nowrap text-muted">
                              + {f.requirementsUGX.toLocaleString()} req.
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-muted" aria-label="Not offered">
                          —
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="border-t border-line bg-[#fafbfd] px-4 py-3 text-[12.5px] text-muted sm:px-5">
        Amounts in UGX, per term, as given by the school.
        {anyReq ? ' “req.” is the extra cost of requirements (uniform, books, etc.).' : ''}
      </p>
    </div>
  );
}

// ───────────────────────── 7. Applications ─────────────────────────

/** Classes open for admission, dates and what to bring, and how to apply (the enquiry form on this page). */
export function Applications({
  admissions,
  profileDoc,
}: {
  admissions: Admission[];
  profileDoc: { name: string; url: string } | null;
}) {
  return (
    <div className="space-y-3">
      {admissions.length > 0 ? (
        admissions.map((a) => (
          <div
            key={`${a.classLabel}-${a.year}`}
            className="rounded-[16px] border-l-4 border-l-orange bg-[#fffdf9] p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-navy">
                {a.classLabel} · {a.year}
              </h3>
              {a.placesLeft !== null && (
                <Badge tone={a.placesLeft > 0 ? 'amber' : 'red'}>
                  {a.placesLeft > 0 ? `${a.placesLeft} places left` : 'Full'}
                </Badge>
              )}
            </div>
            <p className="mt-2 flex flex-wrap gap-4 text-sm">
              {a.interviewDate && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="size-4 text-muted" aria-hidden /> Interviews:{' '}
                  <strong>{date(a.interviewDate)}</strong>
                </span>
              )}
              {a.reportingDate && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4 text-muted" aria-hidden /> Reporting:{' '}
                  <strong>{date(a.reportingDate)}</strong>
                </span>
              )}
            </p>
            {a.requirements && (
              <p className="mt-2 text-sm text-muted">
                <span className="font-semibold text-ink">Bring: </span>
                {a.requirements}
              </p>
            )}
          </div>
        ))
      ) : (
        <p className="text-muted">
          The school has not listed open classes yet. You can still ask about places.
        </p>
      )}
      <div className={cn(box, 'flex flex-col gap-3 p-4 sm:flex-row sm:items-center')}>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-ink">Apply to this school</p>
          <p className="text-sm text-muted">
            Send your application through the form on this page: the learner&apos;s class and your contacts.
            The school replies to you directly.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="#enquiry" className={cn(buttonVariants(), 'rounded-full px-5')}>
            <Send className="size-4" aria-hidden /> Apply now
          </a>
          {profileDoc && (
            <a
              href={profileDoc.url}
              target="_blank"
              rel="noopener"
              className={cn(buttonVariants({ variant: 'outline' }), 'rounded-full px-4')}
            >
              <FileText className="size-4" aria-hidden /> School profile
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
