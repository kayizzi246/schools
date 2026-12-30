import { FeesTable } from './fees-table';
import {
  ArrowRight,
  BadgeCheck,
  BedDouble,
  BookOpen,
  Calendar,
  Church,
  ClipboardCheck,
  Globe,
  GraduationCap,
  Landmark,
  MapPin,
  Users,
  type LucideIcon,
  Check,
  Download,
  FileText,
  Mail,
  Phone,
  TrendingDown,
  TrendingUp,
  UserRound,
} from 'lucide-react';
import { label } from '@edu/shared';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { EMPTY, date, displayPhone, ugx } from '@/lib/format';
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

const box = 'rounded-[12px] border border-line bg-white';

// ───────────────────────── 1. School information ─────────────────────────

/** Label / value table like the template's top-right block; values may be links. */
export function InfoTable({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className={cn(box, 'grid overflow-hidden sm:grid-cols-2')}>
      {rows.map(([k, v], i) => (
        <div
          key={k}
          className={cn(
            'grid grid-cols-[140px_minmax(0,1fr)] gap-3 border-line px-4 py-3 text-[15px]',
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
  country?: string;
  phone: string | null;
  otherPhones?: string[];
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

type ContactInfo = Pick<
  SchoolInfo,
  'address' | 'district' | 'country' | 'phone' | 'otherPhones' | 'email' | 'website'
>;

/** Contact tiles (address, phone, email, website), each one a link. Shown low on the profile, by Location. */
export function SchoolContact({
  info,
  showAll,
}: {
  /** Phone, email and website also when they are empty: "Not given". */
  showAll?: boolean;
  info: ContactInfo;
}) {
  return <ContactList info={info} showAll={showAll} />;
}

/**
 * "School information" card: key facts as icon tiles and, when the school uploaded one, a download bar for its
 * profile PDF; the contact tiles too unless `contact` is false. Facts not given are left out instead of "Not given".
 */
export function SchoolInfoCard({ info, contact = true }: { info: SchoolInfo; contact?: boolean }) {
  return (
    <div className={cn(box, 'overflow-hidden')}>
      {contact && (
        <div className="p-3">
          <ContactList info={info} />
        </div>
      )}
      <SchoolFacts info={info} />
    </div>
  );
}

/**
 * How to reach a school (owner, 2026-12-29: phones first, straight to the point): one short row each, and the whole row
 * is the button: it calls, writes, opens the site or the map. On phones what is not given is left out.
 */
function ContactList({ info, showAll }: { showAll?: boolean; info: ContactInfo }) {
  const site = info.website?.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const address = [info.address, info.address?.includes(info.district) ? null : info.district]
    .filter(Boolean)
    .join(', ');
  const rows: {
    icon: LucideIcon;
    name: string;
    value: string | null;
    act: string;
    href?: string;
    out?: boolean;
  }[] = [
    {
      icon: Phone,
      name: 'Phone',
      value: info.phone && displayPhone(info.phone),
      act: 'Call',
      href: `tel:${info.phone?.replace(/\s/g, '')}`,
    },
    // Every number of the school (owner, 2026-12-30).
    ...(info.otherPhones ?? []).map((p, i) => ({
      icon: Phone,
      name: `Phone ${i + 2}`,
      value: displayPhone(p),
      act: 'Call',
      href: `tel:${p.replace(/\s/g, '')}`,
    })),
    {
      icon: MapPin,
      name: 'Address',
      value: address,
      act: 'Map',
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address}, ${info.country ?? 'Uganda'}`)}`,
      out: true,
    },
    { icon: Mail, name: 'Email', value: info.email, act: 'Write', href: `mailto:${info.email}` },
    {
      icon: Globe,
      name: 'Website',
      value: site || null,
      act: 'Open',
      href: info.website ?? undefined,
      out: true,
    },
  ];
  return (
    <ul className="grid gap-2 sm:grid-cols-2" aria-label="Contact">
      {rows
        .filter((r) => r.value || showAll)
        .map((r) => {
          const body = (
            <>
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-white text-[#14532d]">
                <r.icon className="size-[19px]" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] leading-tight text-muted max-sm:sr-only">{r.name}</span>
                <span
                  className={cn(
                    'line-clamp-2 text-[15.5px] leading-snug [overflow-wrap:anywhere]',
                    r.value ? 'font-[700] text-ink' : 'text-muted',
                  )}
                >
                  {r.value ?? 'Not given'}
                </span>
              </span>
            </>
          );
          const row = 'flex min-h-14 items-center gap-3 rounded-[14px] bg-[#eef6f0] p-2 pr-3';
          return (
            <li key={r.name} className={cn(!r.value && 'max-sm:hidden')}>
              {r.value ? (
                <a
                  href={r.href}
                  {...(r.out && { target: '_blank', rel: 'noopener noreferrer nofollow' })}
                  className={cn(
                    row,
                    'transition-colors hover:bg-[#e0eee4] focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none',
                  )}
                >
                  {body}
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-3.5 py-1.5 text-[14px] font-[700]',
                      r.act === 'Call' ? 'bg-navy text-white' : 'bg-white text-navy',
                    )}
                  >
                    {r.act}
                  </span>
                </a>
              ) : (
                <div className={row}>{body}</div>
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
      <div className="bg-[#fafbfd] p-3">
        <h3 className="mb-3 text-[13px] font-bold tracking-[0.08em] text-muted uppercase">Key facts</h3>
        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {shown.map(([Icon, k, v]) => (
            <div
              key={k}
              className="flex flex-col items-start gap-1.5 rounded-[12px] border border-line bg-white p-3 sm:flex-row sm:gap-2.5"
            >
              <Icon className="mt-0.5 size-[18px] shrink-0 text-navy/70" aria-hidden />
              <div className="min-w-0">
                <dt className="text-[13px] text-muted">{k}</dt>
                <dd className="text-[15px] leading-snug font-bold break-words text-ink">{v}</dd>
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
            <p className="text-[15px] font-bold text-ink">School profile</p>
            <p className="truncate text-[13.5px] text-muted">{info.profileDoc.name} · PDF</p>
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
    <div className="space-y-3">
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
                <p className="inline-flex items-center gap-1.5 text-[15px] font-bold text-ink">
                  <Check className="size-4 text-ok" aria-hidden />
                  {names.get(p.facilitySlug!) ?? label(p.facilitySlug!)}
                </p>
                {p.caption && <p className="mt-0.5 text-[14px] text-muted">{p.caption}</p>}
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
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[14px] font-semibold text-ink"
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
        <li key={`${p.name}-${p.title}`} className={cn(box, 'flex gap-3 p-3')}>
          <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-page">
            {p.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- storage URL
              <img src={p.photoUrl} alt={p.name} className="size-full object-cover" loading="lazy" />
            ) : (
              <UserRound className="size-7 text-muted" aria-hidden />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[16px] font-bold text-ink">{p.name}</p>
            <p className="text-[14px] font-semibold text-orange-text">{p.title}</p>
            {p.caption && <p className="mt-1 text-[14px] leading-snug text-muted">{p.caption}</p>}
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
            <p className="text-[15px] font-medium text-muted">
              {r.title}
              {r.note && <span className="block text-[13px]">{r.note}</span>}
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {r.items.map((x) => (
                <li key={x} className="rounded-full bg-page px-2.5 py-1 text-[14px] font-semibold text-ink">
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

/** A year with no first grades and no candidates was left empty in the form: not a school where everybody failed. */
const isKnown = (r: ExamResult) => r.firstGrades > 0 || r.candidates !== null;

/**
 * UNEB results (owner, 2026-12-29: open, a new design): a card per exam with the newest year large, how many of the
 * candidates that is, and a bar per year to compare.
 */
export function ResultsBlock({ results }: { results: ExamResult[] }) {
  const exams = (['PLE', 'UCE', 'UACE'] as const).filter((e) => results.some((r) => r.exam === e));
  return (
    <div className={cn('grid gap-3', exams.length > 1 && 'md:grid-cols-2')}>
      {exams.map((exam) => {
        const rows = results.filter((r) => r.exam === exam).sort((a, b) => b.year - a.year);
        const known = rows.filter(isKnown);
        const [top, before] = known;
        const most = Math.max(1, ...known.map((r) => r.firstGrades));
        const share = (r: ExamResult) =>
          r.candidates ? Math.round((r.firstGrades / r.candidates) * 100) : null;
        const pct = top ? share(top) : null;
        const change = top && before ? top.firstGrades - before.firstGrades : 0;
        return (
          <section
            key={exam}
            aria-label={`${EXAM_NAME[exam]} results`}
            className="overflow-hidden rounded-[18px] bg-[#eef6f0]"
          >
            <div className="on-green flex items-center gap-4 bg-hero p-4 text-white sm:p-5">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-[700] text-white/90">
                  {EXAM_NAME[exam]}
                  {top && ` · ${top.year}`}
                </p>
                {top ? (
                  <>
                    <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[44px] leading-none font-[900] tracking-[-0.04em] tabular-nums">
                        {top.firstGrades.toLocaleString()}
                      </span>
                      <span className="text-[16px] font-[700]">{FIRST[exam].toLowerCase()}</span>
                    </p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14.5px] text-white/90">
                      {top.candidates !== null && (
                        <span>of {top.candidates.toLocaleString()} candidates</span>
                      )}
                      {change !== 0 && (
                        <span className="inline-flex items-center gap-1 font-[700] text-white">
                          {change > 0 ? (
                            <TrendingUp className="size-4 text-[#7ee2a8]" aria-hidden />
                          ) : (
                            <TrendingDown className="size-4 text-[#ffc46e]" aria-hidden />
                          )}
                          {Math.abs(change).toLocaleString()} {change > 0 ? 'more' : 'fewer'} than{' '}
                          {before!.year}
                        </span>
                      )}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-[20px] font-[800]">{EMPTY}</p>
                )}
              </div>
              {pct !== null && <Ring pct={pct} />}
            </div>
            {rows.length > 1 && (
              <ul className="space-y-3 p-4 sm:px-5">
                {rows.map((r) => (
                  <li key={r.year} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3">
                    <span className="text-[15px] font-[800] text-ink tabular-nums">{r.year}</span>
                    <span aria-hidden className="h-3 overflow-hidden rounded-full bg-white">
                      {isKnown(r) && (
                        <span
                          className={cn(
                            'block h-full rounded-full',
                            r === top ? 'bg-orange' : 'bg-[#2a7a4f]',
                          )}
                          style={{ width: `${(r.firstGrades / most) * 100}%` }}
                        />
                      )}
                    </span>
                    <span className="text-right text-[15px] text-ink tabular-nums">
                      {isKnown(r) ? (
                        <>
                          <strong className="font-[800]">{r.firstGrades.toLocaleString()}</strong>
                          {share(r) !== null && <span className="text-muted"> · {share(r)}%</span>}
                        </>
                      ) : (
                        <span className="text-muted">{EMPTY}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** How many of the candidates got a first grade, as a ring. */
function Ring({ pct }: { pct: number }) {
  return (
    <div className="relative grid size-[84px] shrink-0 place-items-center">
      <svg viewBox="0 0 84 84" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="42" cy="42" r="36" fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="8" />
        <circle
          cx="42"
          cy="42"
          r="36"
          fill="none"
          stroke="#f39c32"
          strokeWidth="8"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${pct} 100`}
        />
      </svg>
      <p className="text-[20px] font-[900] tracking-[-0.03em] tabular-nums">
        {pct}%<span className="sr-only"> of the candidates</span>
      </p>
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
          <table className="w-full text-left text-[15px]">
            <thead className="bg-[#f7f9fc] text-[13px] text-muted">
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
        <div className={cn(box, 'p-3')}>
          <p className="text-[13px] font-semibold tracking-wide text-muted uppercase">Games</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {games.map((g) => (
              <li key={g.name} className="rounded-full bg-ok-bg px-3 py-1 text-[14px] font-semibold text-ok">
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
      <p className="rounded-[12px] border border-line bg-white px-4 py-4 text-muted">
        This school has not given its fees yet. Call the school and ask.
      </p>
    );
  return <FeesTable fees={fees} year={year} requirements={requirements} />;
}

// ───────────────────────── 7. Applications ─────────────────────────

/** Classes open for admission, dates and what to bring, and the school's profile PDF when it has one. */
export function Applications({
  admissions,
  profileDoc,
  canApply = false,
  phone = null,
}: {
  admissions: Admission[];
  profileDoc: { name: string; url: string } | null;
  /** The school takes online applications. */
  canApply?: boolean;
  phone?: string | null;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-[18px] bg-[#fff1de] p-4 sm:p-5">
        <span className="grid size-13 shrink-0 place-items-center rounded-[15px] bg-orange text-on-orange">
          <ClipboardCheck className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 basis-48">
          <p className="text-[20px] leading-tight font-[800] tracking-[-0.01em] text-ink">
            {canApply ? 'Apply from your phone' : 'Ask for a place'}
          </p>
          <p className="mt-1 text-[15.5px] text-ink">
            {canApply
              ? 'Three short steps. The school answers you.'
              : phone
                ? 'Call the school and ask which classes are open.'
                : 'Contact the school and ask which classes are open.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 max-sm:w-full">
          {canApply ? (
            <a href="#apply" className={cn(applyBtn, 'bg-orange text-on-orange hover:bg-orange-hover')}>
              Apply online <ArrowRight className="size-[18px]" aria-hidden />
            </a>
          ) : (
            phone && (
              <a
                href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                className={cn(applyBtn, 'bg-navy text-white hover:bg-navy-deep')}
              >
                <Phone className="size-[18px]" aria-hidden /> Call the school
              </a>
            )
          )}
          {profileDoc && (
            <a
              href={profileDoc.url}
              target="_blank"
              rel="noopener"
              className={cn(applyBtn, 'bg-white text-navy hover:bg-[#f3f7f4]')}
            >
              <FileText className="size-[18px]" aria-hidden /> School profile
            </a>
          )}
        </div>
      </div>

      {admissions.length > 0 && (
        <ul className={cn('grid gap-3', admissions.length > 1 && 'md:grid-cols-2')}>
          {admissions.map((a) => (
            <li
              key={`${a.classLabel}-${a.year}`}
              className="flex min-w-0 flex-col gap-3.5 rounded-[18px] bg-[#eef6f0] p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="min-w-0 text-[21px] leading-tight font-[800] tracking-[-0.01em] break-words text-ink">
                  {a.classLabel}
                  <span className="mt-0.5 block text-[14.5px] font-[600] tracking-normal text-muted">
                    For {a.year}
                  </span>
                </h3>
                {a.placesLeft !== null && (
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-3 py-1.5 text-[14.5px] font-[700]',
                      a.placesLeft > 0 ? 'bg-[#14532d] text-white' : 'bg-bad-bg text-bad',
                    )}
                  >
                    {a.placesLeft > 0
                      ? `${a.placesLeft} ${a.placesLeft === 1 ? 'place' : 'places'} left`
                      : 'Full'}
                  </span>
                )}
              </div>
              {(a.interviewDate || a.reportingDate) && (
                <div className="grid grid-cols-2 gap-2.5">
                  {a.interviewDate && <DayTile name="Interview" iso={a.interviewDate} />}
                  {a.reportingDate && <DayTile name="Reporting" iso={a.reportingDate} />}
                </div>
              )}
              {a.requirements && (
                <p className="rounded-[14px] bg-white p-3.5 text-[15.5px] leading-relaxed break-words text-ink">
                  <span className="mb-0.5 block text-[14px] font-[700] text-[#14532d]">What to bring</span>
                  {a.requirements}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const applyBtn =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[16px] font-[700] transition-colors focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none max-sm:flex-1';

/** A date as a leaf of a wall calendar. */
function DayTile({ name, iso }: { name: string; iso: string }) {
  const d = new Date(iso);
  const part = (o: Intl.DateTimeFormatOptions) =>
    d.toLocaleDateString('en-GB', { ...o, timeZone: 'Africa/Kampala' });
  return (
    <p className="flex min-w-0 items-center gap-2 rounded-[14px] bg-white p-2 sm:gap-3 sm:p-2.5">
      <span
        aria-hidden
        className="grid w-10 shrink-0 overflow-hidden rounded-[10px] sm:w-12 bg-[#eef6f0] text-center leading-none"
      >
        <span className="bg-[#14532d] py-1 text-[12px] font-[700] text-white">
          {part({ month: 'short' })}
        </span>
        <span className="py-1.5 text-[19px] font-[900] text-ink tabular-nums">
          {part({ day: 'numeric' })}
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-[14px] font-[600] text-ink sm:text-muted">{name}</span>
        <span className="block text-[15px] leading-snug font-[700] text-ink max-sm:sr-only">{date(iso)}</span>
      </span>
    </p>
  );
}
