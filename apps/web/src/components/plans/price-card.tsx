import { Check, X } from 'lucide-react';
import {
  INSTITUTION_PHOTO_LIMIT,
  INSTITUTION_PLAN_ADDS,
  SCHOOL_PLAN_FEATURES,
  SCHOOL_PLAN_ROWS,
  type ListingPlanCode,
} from '@edu/shared';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

export const PLAN_ORDER: ListingPlanCode[] = ['FREE', 'STANDARD', 'FEATURED'];

/** One line about a plan, in the payment pop-up. */
export const PLAN_LINE: Record<'school' | 'institution', Record<ListingPlanCode, string>> = {
  school: {
    FREE: 'Be found by parents, with your contacts, fees and photos.',
    STANDARD: 'Give parents what they need to choose you and apply online.',
    FEATURED: 'Top of matching searches, with your video, flier and map.',
  },
  institution: {
    FREE: 'Be found by students, with your programmes and tuition.',
    STANDARD: 'Show more of your campus and see who visits your page.',
    FEATURED: 'Stand at the top of matching searches.',
  },
};

export interface PlanItem {
  text: string;
  /** In this plan, or only in a higher one. */
  has: boolean;
}

/**
 * Everything there is, ticked or crossed for this plan (owner, 2027-01-02; before: only what it adds). The same rows
 * in the same order on every plan, so the cards can be read side by side.
 */
export function planItems(kind: 'school' | 'institution', code: ListingPlanCode): PlanItem[] {
  const level = PLAN_ORDER.indexOf(code);
  const featured = { text: 'Featured placement in matching searches', has: code === 'FEATURED' };
  if (kind === 'school') {
    const mine = SCHOOL_PLAN_FEATURES[code];
    const rows = SCHOOL_PLAN_ROWS.filter((r) => r.key !== 'photos').map((r) => ({
      text: r.label,
      has: Boolean(mine[r.key]),
    }));
    // Photos are in every plan: with the other ticks, not between the crosses.
    return [
      ...rows.slice(0, 2),
      { text: `Up to ${mine.photos} photos`, has: true },
      ...rows.slice(2),
      featured,
    ];
  }
  const adds = (c: ListingPlanCode) =>
    INSTITUTION_PLAN_ADDS[c]
      .filter((t) => t !== featured.text && !/photos$/.test(t))
      .map((text) => ({ text, has: level >= PLAN_ORDER.indexOf(c) }));
  return [
    ...adds('FREE'),
    { text: `Up to ${INSTITUTION_PHOTO_LIMIT[code]} photos`, has: true },
    ...adds('STANDARD'),
    ...adds('FEATURED'),
    featured,
  ];
}

/** The ticks and crosses. */
export function PlanItems({ items, className }: { items: PlanItem[]; className?: string }) {
  return (
    <ul className={className}>
      {items.map(({ text, has }) => (
        <li
          key={text}
          className={cn(
            'flex items-start gap-3 py-2.5 text-[15.5px] leading-snug',
            has ? 'font-medium text-ink' : 'text-muted',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'grid size-5 shrink-0 place-items-center rounded-full',
              has ? 'bg-[#15803d] text-[#ffffff]' : 'bg-[#fbe3e1] text-[#a3261b]',
            )}
          >
            {has ? (
              <Check className="size-3" strokeWidth={3.5} />
            ) : (
              <X className="size-3" strokeWidth={3.5} />
            )}
          </span>
          <span className="min-w-0">
            {!has && <span className="sr-only">Not included: </span>}
            {text}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Button looks for the card: solid green on the highlighted plan, light green with an outline on the others. */
export const priceButton = (main: boolean) =>
  cn(
    'flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[9px] px-4 text-[16px] font-bold focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none disabled:cursor-default disabled:opacity-60',
    main ? 'price-btn-main text-white' : 'price-btn text-navy',
  );

/**
 * One plan (owner's reference, 2026-12-15): white card, name, a large price, the button, then everything
 * there is, ticked or crossed.
 * The highlighted plan has a thick green edge. Used on "For schools" and in the dashboard, so both always look alike.
 */
export function PriceCard({
  id,
  as: Heading = 'h3',
  name,
  priceUGX,
  periodDays = 120,
  main,
  badge,
  items,
  action,
}: {
  id: string;
  as?: 'h2' | 'h3';
  name: string;
  priceUGX: number;
  periodDays?: number;
  main: boolean;
  badge?: string;
  items: PlanItem[];
  action: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={`plan-${id}`}
      className={cn('h-full rounded-[16px]', main ? 'price-edge p-1' : 'price-line p-px')}
    >
      <div
        className={cn(
          'flex h-full flex-col bg-white text-ink',
          main ? 'rounded-[12px] p-4 md:p-5' : 'rounded-[15px] p-[19px] md:p-[23px]',
        )}
      >
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
          <Heading id={`plan-${id}`} className="text-[20px] leading-tight font-semibold text-ink">
            {name}
          </Heading>
          {badge && (
            <span className="rounded-full bg-[#dff3e6] px-2.5 py-1 text-[13px] leading-5 font-bold text-[#14532d]">
              {badge}
            </span>
          )}
        </div>
        <p className="mt-4 text-[35px] leading-none font-[800] tracking-[-0.03em] text-ink tabular-nums">
          {priceUGX ? ugx(priceUGX) : 'Free'}
        </p>
        <p className="mt-2.5 text-[15px] leading-relaxed text-muted tabular-nums md:min-h-12">
          {priceUGX ? (
            <>
              per term (about 4 months)
              <br />
              about <strong className="font-semibold">{ugx(Math.round(priceUGX / periodDays))}</strong> a day
            </>
          ) : (
            'for as long as you like'
          )}
        </p>
        <div className="mt-4">{action}</div>
        <p className="mt-6 text-[14px] font-semibold tracking-[0.02em] text-ink uppercase">What’s included</p>
        <PlanItems items={items} className="mt-2 divide-y divide-line" />
      </div>
    </section>
  );
}
