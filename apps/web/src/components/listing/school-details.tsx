import { UnlockButton } from '@/components/access/unlock-button';
import {
  Award,
  BookOpen,
  Flag,
  GraduationCap,
  Hash,
  Landmark,
  MapPin,
  Trophy,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { COMBINATIONS, label } from '@edu/shared';

/**
 * The school's own answers on its public page (the owner's Access form, 2026-12-28). Only what was filled in shows;
 * the bursar's and director's phones are never sent to the page.
 */
export function SchoolDetails({
  s,
}: {
  s: {
    levels: string[];
    ownership: string | null;
    district: { name: string };
    country: string;
    unebCentre: string | null;
    unebCentreNo: string | null;
    unebRanking: string | null;
    vocationalStatus: string | null;
  };
}) {
  const rows: [LucideIcon, string, string | null][] = [
    [GraduationCap, 'Levels', s.levels.map(label).join(', ') || null],
    [Landmark, 'Ownership', s.ownership && label(s.ownership)],
    [MapPin, 'District', s.district.name],
    [Flag, 'Country', label(s.country)],
    // One answer (owner, 2026-12-28): the number; the name only while a school has no number yet.
    s.unebCentreNo ? [Hash, 'UNEB centre number', s.unebCentreNo] : [Landmark, 'UNEB centre', s.unebCentre],
    [Trophy, 'UNEB ranking', s.unebRanking],
    [
      Wrench,
      'Vocational',
      s.vocationalStatus && s.vocationalStatus !== 'NOT_APPLICABLE' ? label(s.vocationalStatus) : null,
    ],
  ];
  return (
    <dl className="grid gap-2 min-[420px]:grid-cols-2 lg:grid-cols-3">
      {rows
        .filter(([, , v]) => v)
        .map(([Icon, k, v]) => (
          <div key={k} className="relative min-w-0 rounded-[14px] bg-[#f3f6f4] py-3 pr-3.5 pl-12">
            <dt className="text-[13.5px] text-muted">
              <Icon
                className="absolute top-1/2 left-3.5 size-[22px] -translate-y-1/2 text-navy"
                strokeWidth={1.75}
                aria-hidden
              />
              {k}
            </dt>
            <dd className="text-[16px] leading-snug font-bold break-words text-ink">{v}</dd>
          </div>
        ))}
    </dl>
  );
}

/** Bursaries in the school's own words: parents look for this first, so it has its own band. */
/** `text` is null without a pass: that there are bursaries is free, the details are not (owner, 2026-12-28). */
export function BursaryNote({ text }: { text: string | null }) {
  return (
    <div className="flex items-center gap-3.5 rounded-[16px] bg-[#fff1de] px-4 py-3.5">
      <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-orange text-on-orange">
        <Award className="size-[22px]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[14px] font-bold text-[#8a4b00]">Bursaries</h2>
        <p className="text-[18px] leading-snug font-extrabold break-words text-ink">
          {text ?? 'This school gives bursaries'}
        </p>
      </div>
      {!text && <UnlockButton label="See details" />}
    </div>
  );
}

const chip = 'rounded-full bg-white px-3 py-1.5 text-[15px] font-semibold text-ink';

/** Subjects as chips; A-Level combinations as cards with the subjects behind the letters. */
export function SchoolSubjects({
  subjects,
  combinations,
  combType,
  vocational,
  oLevel,
}: {
  /** The school teaches O-Level: its subjects are named so (a primary school has just "Subjects"). */
  oLevel: boolean;
  subjects: string[];
  combinations: string[];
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
  return (
    <div className="space-y-3">
      {group(oLevel ? 'O-Level subjects' : 'Subjects', BookOpen, subjects)}
      {(combinations.length > 0 || (combType && combType !== 'NOT_APPLICABLE')) && (
        <div className="rounded-[18px] bg-[#f5f3ff] p-4">
          <h3 className="flex flex-wrap items-center gap-2 text-[16px] font-[800] text-ink">
            <GraduationCap className="size-5 text-[#5b21b6]" strokeWidth={1.75} aria-hidden /> A-Level
            combinations
            {combType && combType !== 'NOT_APPLICABLE' && (
              <span className="rounded-full bg-[#5b21b6] px-2.5 py-0.5 text-[13px] font-semibold text-white">
                {label(combType)}
              </span>
            )}
          </h3>
          {combinations.length > 0 && (
            <ul className="mt-3 grid gap-2 min-[480px]:grid-cols-2 lg:grid-cols-3">
              {combinations.map((c) => (
                <li key={c} className="rounded-[12px] bg-white px-3.5 py-2.5">
                  <span className="block text-[17px] font-extrabold text-[#4c1d95]">{c}</span>
                  {COMBINATIONS[c.toUpperCase()] && (
                    <span className="block text-[13.5px] text-muted">{COMBINATIONS[c.toUpperCase()]}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {group('Vocational subjects', Wrench, vocational)}
    </div>
  );
}
