import { Check } from 'lucide-react';
import {
  INSTITUTION_PLAN_ADDS,
  PLAN_NAMES,
  SCHOOL_PLAN_FEATURES,
  SCHOOL_PLAN_ROWS,
  type ListingPlanCode,
} from '@edu/shared';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

export const PLAN_ORDER: ListingPlanCode[] = ['FREE', 'STANDARD', 'FEATURED'];

const SCHOOL_LINE: Record<ListingPlanCode, string> = {
  FREE: 'Be found by parents, with your contacts, fees and facilities.',
  STANDARD: 'Give parents what they need to choose you and apply online.',
  FEATURED: 'Stand at the top of matching searches, with your video, flier and map.',
};

/** What a school plan says on its card: one line, and only what it adds to the plan below it. */
export function schoolPlanCopy(code: ListingPlanCode) {
  const below = PLAN_ORDER[PLAN_ORDER.indexOf(code) - 1];
  const mine = SCHOOL_PLAN_FEATURES[code];
  const added = SCHOOL_PLAN_ROWS.filter((r) =>
    below ? mine[r.key] !== SCHOOL_PLAN_FEATURES[below][r.key] : mine[r.key],
  ).map((r) => (r.key === 'photos' ? `Up to ${mine.photos} photos` : r.label));
  return {
    line: SCHOOL_LINE[code],
    title: below ? `Everything in ${PLAN_NAMES[below]}, plus` : 'What’s included',
    items: code === 'FEATURED' ? ['Featured placement in matching searches', ...added] : added,
  };
}

const INSTITUTION_LINE: Record<ListingPlanCode, string> = {
  FREE: 'Be found by students, with your programmes and tuition.',
  STANDARD: 'Show more of your campus and see who visits your page.',
  FEATURED: 'Stand at the top of matching searches.',
};
/** The same for a university or college. */
export function institutionPlanCopy(code: ListingPlanCode) {
  const below = PLAN_ORDER[PLAN_ORDER.indexOf(code) - 1];
  return {
    line: INSTITUTION_LINE[code],
    title: below ? `Everything in ${PLAN_NAMES[below]}, plus` : 'What’s included',
    items: INSTITUTION_PLAN_ADDS[code],
  };
}

/** Button looks for the card: solid green on the highlighted plan, light green with an outline on the others. */
export const priceButton = (main: boolean) =>
  cn(
    'flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[9px] px-4 text-[16.5px] font-bold focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none disabled:cursor-default disabled:opacity-60',
    main ? 'price-btn-main text-white' : 'price-btn text-navy',
  );

/**
 * One plan (owner's reference, 2026-12-15): white card, name, one line, a large price, the button, then a ticked list.
 * The highlighted plan has a thick green edge. Used on "For schools" and in the dashboard, so both always look alike.
 */
export function PriceCard({
  id,
  as: Heading = 'h3',
  name,
  line,
  priceUGX,
  periodDays = 120,
  main,
  badge,
  title,
  items,
  action,
}: {
  id: string;
  as?: 'h2' | 'h3';
  name: string;
  line: string;
  priceUGX: number;
  periodDays?: number;
  main: boolean;
  badge?: string;
  title: string;
  items: string[];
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
          main ? 'rounded-[12px] p-5 md:p-6' : 'rounded-[15px] p-[23px] md:p-[27px]',
        )}
      >
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
          <Heading id={`plan-${id}`} className="text-[20.5px] leading-tight font-semibold text-ink">
            {name}
          </Heading>
          {badge && (
            <span className="rounded-full bg-[#dff3e6] px-2.5 py-1 text-[13.5px] leading-5 font-bold text-[#14532d]">
              {badge}
            </span>
          )}
        </div>
        <p className="mt-3 text-[16px] leading-relaxed text-muted md:min-h-[72px] xl:min-h-12">{line}</p>
        <p className="mt-5 text-[36px] leading-none font-[800] tracking-[-0.03em] text-ink tabular-nums">
          {priceUGX ? ugx(priceUGX) : 'Free'}
        </p>
        <p className="mt-2.5 text-[15.5px] leading-relaxed text-muted tabular-nums md:min-h-12">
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
        <div className="mt-5">{action}</div>
        <p className="mt-8 text-[14.5px] font-semibold tracking-[0.02em] text-ink uppercase">{title}</p>
        <ul className="mt-4 grid gap-3.5 pb-2">
          {items.map((t) => (
            <li key={t} className="flex gap-3 text-[16px] leading-snug text-muted">
              <span
                aria-hidden
                className="mt-px grid size-[18px] shrink-0 place-items-center rounded-full bg-[#15803d] text-[#ffffff]"
              >
                <Check className="size-3" strokeWidth={3.5} />
              </span>
              {t}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
