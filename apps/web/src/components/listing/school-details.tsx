import { cn } from '@/lib/utils';
import { UnlockButton } from '@/components/access/unlock-button';
import {
  Award,
  BookOpen,
  Flag,
  FlaskConical,
  GraduationCap,
  Hash,
  House,
  Landmark,
  MapPin,
  Palette,
  Trophy,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { COMBINATIONS, label } from '@edu/shared';
import { examRank, type ExamRank } from '@/lib/exam';
import { featureIcon } from '@/lib/feature-icons';

/**
 * The school's own answers on its public page: every field of the owner's Access file (2026-12-28: "don't leave out any
 * field"), "Not given" when it is empty. UNEB and subjects only where the level has them;
 * the bursar's and director's phones are never sent to the page.
 */
export function SchoolDetails({
  s,
  facts,
}: {
  /** Type, category, curriculum and religion: first in the list. The levels are left out: the type says them. */
  facts: { label: string; value: React.ReactNode; icon?: LucideIcon }[];
  s: {
    ownership: string | null;
    address: string | null;
    levels: string[];
    showsSubjects: boolean;
    subjectsOLevel: string[];
    combinationsALevel: string[];
    vocationalSubjects: string[];
    bursariesNote: string | null;
    bursariesLocked: boolean;
    district: { name: string };
    country: string;
    unebCentre: string | null;
    unebCentreNo: string | null;
    unebRanking: string | null;
    examPublished?: boolean;
    vocationalStatus: string | null;
  };
}) {
  const exam = s.examPublished ? examRank(s.unebRanking) : null;
  const secondary = s.levels.some((l) => l === 'O_LEVEL' || l === 'A_LEVEL');
  const nurseryOnly = s.levels.length > 0 && s.levels.every((l) => l === 'KINDERGARTEN');
  const rows: [LucideIcon, string, React.ReactNode][] = [
    ...facts.map((f): [LucideIcon, string, React.ReactNode] => [f.icon ?? BookOpen, f.label, f.value]),
    [Landmark, 'Ownership', s.ownership && label(s.ownership)],
    [MapPin, 'District', s.district.name],
    [House, 'Address', s.address],
    [Flag, 'Country', label(s.country)],
  ];
  if (!nurseryOnly || s.unebCentreNo || s.unebCentre || s.unebRanking)
    rows.push(
      // One answer (owner, 2026-12-28): the number; the name only while a school has no number yet.
      !s.unebCentreNo && s.unebCentre
        ? [Hash, 'UNEB centre', s.unebCentre]
        : [Hash, 'UNEB centre number', s.unebCentreNo],
    );
  if (!exam && (!nurseryOnly || s.unebRanking)) rows.push([Trophy, 'UNEB ranking', s.unebRanking]);
  rows.push([Wrench, 'Vocational', s.vocationalStatus && label(s.vocationalStatus)]);
  // What is filled in has a part of its own on the page; here only that it is missing.
  if (!s.bursariesNote && !s.bursariesLocked) rows.push([Award, 'Bursaries', null]);
  if (s.showsSubjects) {
    if (!nurseryOnly && !s.subjectsOLevel.length)
      rows.push([BookOpen, secondary ? 'O-Level subjects' : 'Subjects', null]);
    if (secondary && !s.combinationsALevel.length) rows.push([GraduationCap, 'A-Level combinations', null]);
    if (s.vocationalStatus === 'VOCATIONAL' && !s.vocationalSubjects.length)
      rows.push([Wrench, 'Vocational subjects', null]);
  }
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-[20px] bg-[#f3f6f4] p-3.5 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-5 sm:p-5">
      {rows.map(([Icon, k, v]) => (
        // Phones show only what is known; larger screens also say what is missing (owner, 2026-12-28 and 29).
        <div
          key={k}
          className={cn('relative min-h-9 min-w-0 pl-11 sm:min-h-11 sm:pl-14', !v && 'max-sm:hidden')}
        >
          <dt className="text-[13.5px] leading-tight text-muted">
            <span
              className="absolute top-0 left-0 grid size-9 place-items-center rounded-[11px] bg-white text-navy sm:size-11 sm:rounded-[12px]"
              aria-hidden
            >
              <Icon className="size-5" strokeWidth={1.75} />
            </span>
            {k}
          </dt>
          <dd className="mt-0.5 text-[14.5px] leading-snug font-bold tracking-[-0.01em] break-words text-ink sm:text-[15.5px]">
            {v || <span className="font-medium text-muted">Not given</span>}
          </dd>
        </div>
      ))}
      {exam && <ExamBand e={exam} />}
    </dl>
  );
}

/** The school's place in the national exams, across the whole list so it is seen at once (owner, 2026-12-30). */
function ExamBand({ e }: { e: ExamRank }) {
  return (
    <div className="col-span-full flex items-center gap-3 rounded-[16px] bg-[#fff1de] p-3 sm:gap-4 sm:px-4 sm:py-3.5">
      <span
        className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-orange text-on-orange sm:size-14"
        aria-hidden
      >
        <Trophy className="size-6 sm:size-7" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-[14px] leading-tight font-semibold text-[#8a4b00]">
          {e.exam} ({e.code}) {e.year}
        </dt>
        <dd className="mt-1 flex flex-wrap items-baseline gap-x-2 text-ink">
          <span className="text-[24px] leading-none font-[800] tracking-[-0.02em] whitespace-nowrap tabular-nums sm:text-[28px]">
            No. {e.rank.toLocaleString()}
          </span>
          <span className="text-[14.5px] font-semibold whitespace-nowrap tabular-nums sm:text-[16px]">
            of {e.of.toLocaleString()} schools
          </span>
        </dd>
      </div>
      {e.top && (
        <span className="shrink-0 rounded-full bg-navy px-3 py-1.5 text-[14px] font-bold whitespace-nowrap text-white sm:px-4 sm:text-[15px]">
          {e.top}
        </span>
      )}
    </div>
  );
}

/** What the school has, right after its details and in the same look (owner, 2026-12-30). */
export function SchoolFacilities({ items }: { items: { slug: string; name: string }[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 rounded-[20px] bg-[#f3f6f4] p-3.5 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-4 sm:p-5">
      {items.map((f) => {
        const Icon = featureIcon(f.name);
        return (
          <li key={f.slug} className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-white text-navy sm:size-11"
              aria-hidden
            >
              <Icon className="size-5" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 text-[15px] leading-snug font-bold break-words text-ink sm:text-[16px]">
              {f.name}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Bursaries in the school's own words: parents look for this first, so it has its own band. */
/** `text` is null without a pass: that there are bursaries is free, the details are not (owner, 2026-12-28). */
export function BursaryNote({ text }: { text: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-3.5 rounded-[16px] bg-[#fff1de] px-4 py-3.5">
      <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-orange text-on-orange">
        <Award className="size-[22px]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 max-sm:basis-[60%]">
        <h2 className="text-[14px] font-bold text-[#8a4b00]">Bursaries</h2>
        <p className="text-[18px] leading-snug font-extrabold break-words text-ink">
          {text ?? 'This school gives bursaries'}
        </p>
      </div>
      {!text && (
        <div className="max-sm:w-full max-sm:*:w-full max-sm:*:justify-center">
          <UnlockButton label="See details" />
        </div>
      )}
    </div>
  );
}

const chip = 'rounded-full bg-white px-3 py-1.5 text-[15px] font-semibold text-ink';

const LOOK = {
  science: { box: 'border-[#0369a1] bg-[#eaf4fb]', tile: 'bg-[#0369a1]', code: 'text-[#075985]' },
  arts: { box: 'border-[#c2410c] bg-[#fdf0e9]', tile: 'bg-[#c2410c]', code: 'text-[#9a3412]' },
};

/** The combinations of one kind: the letters, and the subjects behind them. */
function Combinations({
  title,
  icon: Icon,
  items,
  look,
}: {
  title: string;
  icon: LucideIcon;
  items: string[];
  look: keyof typeof LOOK;
}) {
  if (!items.length) return null;
  const l = LOOK[look];
  return (
    <section aria-label={title} className={cn('rounded-[18px] border-t-4 p-4', l.box)}>
      <h3 className="mb-3 flex items-center gap-2.5 text-[17px] font-[800] text-ink">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-[10px] text-white', l.tile)}>
          <Icon className="size-5" aria-hidden />
        </span>
        {title}
      </h3>
      <ul className="divide-y divide-[#e3e8ee] rounded-[12px] bg-white px-3.5">
        {items.map((c) => (
          <li key={c} className="flex items-baseline gap-3 py-2.5">
            <span className={cn('min-w-12 text-[17px] font-[800]', l.code)}>{c}</span>
            {COMBINATIONS[c.toUpperCase()] && (
              <span className="min-w-0 text-[14.5px] text-ink">{COMBINATIONS[c.toUpperCase()]}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Subjects as chips; A-Level combinations in a box for Sciences and a box for Arts. */
export function SchoolSubjects({
  subjects,
  combinations,
  arts,
  combType,
  vocational,
  oLevel,
}: {
  /** The school teaches O-Level: its subjects are named so (a primary school has just "Subjects"). */
  oLevel: boolean;
  subjects: string[];
  combinations: string[];
  /** Those of `combinations` that are Arts. */
  arts: string[];
  combType: string | null;
  vocational: string[];
}) {
  const group = (title: string, Icon: LucideIcon, items: string[]) =>
    items.length > 0 && (
      <div className="rounded-[18px] bg-[#f3f6f4] p-4">
        <h3 className="mb-3 flex items-center gap-2 text-[16px] font-[800] text-ink">
          <Icon className="size-5 text-navy" strokeWidth={1.75} aria-hidden /> {title}
        </h3>
        <ul className="flex flex-wrap gap-2">
          {items.map((x) => (
            <li key={x} className={chip}>
              {x}
            </li>
          ))}
        </ul>
      </div>
    );
  const sciences = combinations.filter((c) => !arts.includes(c));
  const ofArts = combinations.filter((c) => arts.includes(c));
  return (
    <div className="space-y-3">
      {group(oLevel ? 'O-Level subjects' : 'Subjects', BookOpen, subjects)}
      {/* Sciences and Arts: a box and a colour each, as in the school's form (owner, 2026-12-29). */}
      {combinations.length > 0 && (
        <div className={cn('grid gap-3', sciences.length > 0 && ofArts.length > 0 && 'sm:grid-cols-2')}>
          <Combinations
            title="Combinations: A-Level Sciences"
            icon={FlaskConical}
            items={sciences}
            look="science"
          />
          <Combinations title="Combinations: A-Level Arts" icon={Palette} items={ofArts} look="arts" />
        </div>
      )}
      {/* No list yet: only what the school said. */}
      {!combinations.length &&
        combType &&
        combType !== 'NOT_APPLICABLE' &&
        group('A-Level', GraduationCap, [label(combType)])}
      {group('Vocational subjects', Wrench, vocational)}
    </div>
  );
}
