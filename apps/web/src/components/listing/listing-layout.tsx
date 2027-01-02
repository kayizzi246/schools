import Link from 'next/link';
import { Fragment } from 'react';
import { featureIcon } from '@/lib/feature-icons';
import { ChevronDown, MapPin, Phone, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { anchorScroll } from './profile-parts';

/**
 * Parts of the school and university profiles in the owner's reference layout (a property-listing page,
 * 2026-12-12): photos on top; a main column with the name and price, a row of key facts, key features, the
 * description, more facts and fold-out rows; a contact card on the right. Off-white page; the main column is one white
 * panel with lines between its parts.
 */

/** Main column (a white panel) and the contact card beside it (the card goes under the content on phones). */
export function ListingColumns({
  top,
  main,
  aside,
  bar = false,
}: {
  /** The photos: over the panel, with the contact card beside them, like a product page. */
  top?: React.ReactNode;
  main: React.ReactNode;
  aside: React.ReactNode;
  /** The page has the bar at the bottom on phones and tablets: the same buttons are not shown twice there. */
  bar?: boolean;
}) {
  return (
    <div className="mt-2.5 grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-4">
      <div className="min-w-0 space-y-2.5">
        {top}
        <div className="rounded-[18px] bg-white p-3 shadow-[0_1px_2px_rgb(16_24_40/0.04),0_12px_32px_-18px_rgb(15_63_34/0.28)] sm:p-4">
          {main}
        </div>
      </div>
      <aside
        aria-label="Contact"
        className={cn(
          'lg:sticky lg:top-[calc(var(--header-offset)+16px)] lg:transition-[top] lg:duration-300',
          // Not display:none: the application form (a dialog in this card) must still open from the bar.
          bar && 'max-lg:invisible max-lg:h-0 max-lg:overflow-hidden max-lg:[&_dialog]:visible',
        )}
      >
        {aside}
      </aside>
    </div>
  );
}

/**
 * Badges with the Save / Compare / Share buttons on the right, then the name across the full width, the place and the
 * price line. On phones the buttons come under the place.
 */
export function ListingHead({
  badges,
  title,
  place,
  price,
  priceNote,
  askHref = '#enquiry',
  actions,
  meta,
  placeIcon: PlaceIcon = MapPin,
}: {
  badges?: React.ReactNode;
  title: string;
  place: string;
  /** Icon before `place` (a pin by default; a person for a material's provider). */
  placeIcon?: LucideIcon;
  /** e.g. "UGX 1,480,000" (null: no price published). */
  price: string | null;
  /** e.g. "per semester". */
  priceNote?: string;
  /** Without a price: where "Ask about fees" goes (a phone call, or the message form). */
  askHref?: string;
  actions: React.ReactNode;
  /** A small line under the price (reply time, links). */
  meta?: React.ReactNode;
}) {
  return (
    <header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-x-3">
        <div className="flex flex-wrap gap-1.5">{badges}</div>
        <div className="min-w-0 sm:col-span-2 sm:row-start-2">
          <h1 className="text-[25px] leading-[1.15] font-[800] tracking-[-0.02em] break-words text-ink sm:text-[29px] md:text-[33px]">
            {title}
          </h1>
          <p className="mt-1 flex items-center gap-1 text-[15px] text-muted">
            <PlaceIcon className="size-4 shrink-0 text-orange" aria-hidden /> {place}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 max-sm:mt-1 sm:col-start-2 sm:row-start-1">{actions}</div>
      </div>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
        {price ? (
          <>
            <span className="text-[19px] font-extrabold text-ink tabular-nums md:text-[22px]">{price}</span>
            {priceNote && <span className="text-[15px] text-muted">{priceNote}</span>}
          </>
        ) : (
          <a
            href={askHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-navy px-4 text-[16px] font-bold text-navy hover:bg-[#e6f4e9]"
          >
            {askHref.startsWith('tel:') && <Phone className="size-4" aria-hidden />}
            {askHref.startsWith('tel:') ? 'Call to ask the fees' : 'Ask about fees'}
          </a>
        )}
      </p>
      {meta && <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[14px] text-muted">{meta}</div>}
    </header>
  );
}

export type Fact = { label: string; value: React.ReactNode; icon?: LucideIcon };

/**
 * Colours for facts (owner, 2026-12-14: "styled", "different colours"): a pale card, a solid icon tile
 * and a label in the same family; they take turns so neighbours differ. Label text is 7:1+ on its card.
 */
const PALETTE = [
  { card: 'bg-[#ecfdf3]', tile: 'bg-[#16a34a]', label: 'text-[#166534]' },
  { card: 'bg-[#eff6ff]', tile: 'bg-[#2563eb]', label: 'text-[#1e40af]' },
  { card: 'bg-[#f5f3ff]', tile: 'bg-[#7c3aed]', label: 'text-[#5b21b6]' },
  { card: 'bg-[#fff7ed]', tile: 'bg-[#ea580c]', label: 'text-[#9a3412]' },
  { card: 'bg-[#fdf2f8]', tile: 'bg-[#db2777]', label: 'text-[#9d174d]' },
  { card: 'bg-[#f0fdfa]', tile: 'bg-[#0d9488]', label: 'text-[#115e59]' },
] as const;
const tone = (i: number) => PALETTE[i % PALETTE.length]!;

/** "O-Level · A-Level": breaks only between the parts, never inside one. */
function Joined({ text }: { text: string }) {
  const parts = text.split(' · ');
  if (parts.length < 2) return text;
  return parts.map((p, i) => (
    <Fragment key={p}>
      <span className="inline-block">
        {p}
        {i < parts.length - 1 && ' ·'}
      </span>{' '}
    </Fragment>
  ));
}

/** Up to four facts as coloured cards: a solid icon tile, a small capital label and the value under it. */
export function FactRow({ facts, className }: { facts: Fact[]; className?: string }) {
  if (!facts.length) return null;
  return (
    <dl className={cn('grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3', className)}>
      {facts.map(({ label, value, icon: Icon }, i) => (
        <div
          key={label}
          className={cn(
            'relative min-w-0 rounded-[14px] px-4 py-3 sm:py-3.5',
            tone(i).card,
            Icon && 'pl-[52px] sm:pl-[64px]',
          )}
        >
          <dt className={cn('text-[12.5px] font-bold tracking-[0.06em] uppercase', tone(i).label)}>
            {Icon && (
              <span
                className={cn(
                  'absolute top-1/2 left-2.5 grid size-8 -translate-y-1/2 place-items-center rounded-[10px] text-white shadow-sm sm:left-4 sm:size-9',
                  tone(i).tile,
                )}
              >
                <Icon className="size-[18px]" aria-hidden />
              </span>
            )}
            {label}
          </dt>
          <dd className="mt-0.5 text-[16px] font-extrabold break-words text-ink">
            {typeof value === 'string' ? <Joined text={value} /> : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A plain part of the main column: a heading and its content. */
export function Part({
  id,
  title,
  children,
  className,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(anchorScroll, 'mt-3.5 md:mt-4', className)}
    >
      <h2 id={`${id}-title`} className="mb-2 text-[19px] font-extrabold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** What a parent asks about, in this order. Anything that matches none goes under "Also here". */
const FEATURE_GROUPS: [string, RegExp][] = [
  [
    'Sport and activities',
    /pool|swim|sport|field|gym|pitch|music|band|choir|farm|garden|\bart\b|drama|club/i,
  ],
  [
    'Living and care',
    /dorm|hostel|board|accommodation|kitchen|dining|meal|canteen|sick|clinic|health|nurse|bus\b|transport|chapel|mosque|church|prayer|security/i,
  ],
  [
    'Learning',
    /\blab|science|computer|\bict\b|wi-?fi|internet|library|book|class|online|distance|evening|weekend/i,
  ],
];
const GROUP_ORDER = ['Learning', 'Sport and activities', 'Living and care', 'Also here'];
const groupOf = (t: string) => FEATURE_GROUPS.find(([, re]) => re.test(t))?.[0] ?? 'Also here';

function FeatureList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={className}>
      {items.map((t) => {
        const Icon = featureIcon(t);
        return (
          <li key={t} className="flex min-h-10 items-center gap-3 text-[17px] leading-snug text-ink">
            <Icon className="size-[22px] shrink-0 text-navy" strokeWidth={1.75} aria-hidden />
            <span className="min-w-0 break-words">{t}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Features as plain lists, one colour, sorted into named groups so a parent finds what they look for (owner,
 * 2026-12-15: "something very clear"; was coloured cards). A short list stays one list without group names.
 */
export function KeyFeatures({ items }: { items: string[] }) {
  if (!items.length) return null;
  const groups = GROUP_ORDER.map((name) => ({
    name,
    items: items.filter((t) => groupOf(t) === name),
  })).filter((g) => g.items.length);
  if (items.length < 6 || groups.length < 2)
    return (
      <FeatureList
        items={items}
        className="grid gap-x-5 rounded-[18px] bg-[#f3f6f4] px-4 py-3 min-[480px]:grid-cols-2 md:grid-cols-3"
      />
    );
  return (
    <div className={cn('grid gap-2.5 sm:gap-3', groups.length === 3 ? 'md:grid-cols-3' : 'sm:grid-cols-2')}>
      {groups.map((g) => (
        <div key={g.name} className="rounded-[18px] bg-[#f3f6f4] px-4 pt-3 pb-3">
          <h3 className="mb-1.5 text-[15px] font-[600] text-muted">{g.name}</h3>
          <FeatureList
            items={g.items}
            className={cn(groups.length === 3 && 'max-md:min-[480px]:grid max-md:min-[480px]:grid-cols-2')}
          />
        </div>
      ))}
    </div>
  );
}

/** A row that opens to show more (fees detail, subjects, results...). Uses <details>, so it works without JS. */
export function Fold({
  id,
  title,
  icon: Icon,
  count,
  open,
  children,
}: {
  id: string;
  title: string;
  icon: LucideIcon;
  count?: number;
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      id={id}
      open={open}
      className={cn(anchorScroll, 'group rounded-[12px] border border-line bg-white')}
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 font-bold text-ink focus-visible:rounded-[12px] focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/40 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <Icon className="size-[18px] shrink-0 text-navy" aria-hidden />
        <span className="flex-1">{title}</span>
        {count !== undefined && (
          <span className="text-[14px] font-semibold text-muted tabular-nums">{count}</span>
        )}
        <ChevronDown
          className="size-5 shrink-0 text-ink transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="border-t border-line p-3">{children}</div>
    </details>
  );
}

/** The contact card on the right: logo, name and place, then a deep-green box with the actions. */
export function ContactCard({
  heading,
  name,
  place,
  logo,
  children,
}: {
  heading: string;
  name: string;
  place: string;
  logo: React.ReactNode;
  /** The action buttons (use `contactBtn` / `contactBtnLight`). */
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-[14px] border border-line bg-white shadow-[0_8px_24px_-16px_rgba(15,63,34,.35)]">
      <div className="flex items-center gap-3 p-3">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">{heading}</p>
          <p className="mt-1 font-bold text-ink">{name}</p>
          <p className="mt-0.5 text-[14px] text-muted">{place}</p>
        </div>
        {logo}
      </div>
      <div className="on-green space-y-2 bg-navy-deep p-3">{children}</div>
    </div>
  );
}
export const contactBtn =
  'flex min-h-11 w-full items-center justify-center gap-2 rounded-[9px] bg-orange px-3 text-[15px] font-bold text-on-orange transition-colors hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none';
export const contactBtnLight =
  'flex min-h-11 w-full items-center justify-center gap-2 rounded-[9px] border border-white/60 px-3 text-[15px] font-bold text-white transition-colors hover:bg-white/10 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none';

/** "Other … nearby": picture cards in a row that scrolls sideways. */
export function SimilarStrip({
  title,
  items,
}: {
  title: string;
  items: { href: string; name: string; imageUrl: string | null; price: string; sub: string }[];
}) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="similar-title" className="mt-5">
      <h2 id="similar-title" className="mb-3 text-[19px] font-extrabold text-ink">
        {title}
      </h2>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
        {items.map((x) => (
          <li key={x.href} className="w-[220px] shrink-0 snap-start">
            <Link
              href={x.href}
              className="group block overflow-hidden rounded-[12px] border border-line bg-white focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/40 focus-visible:outline-none"
            >
              <div className="aspect-[4/3] bg-page">
                {x.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, already sized
                  <img src={x.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="p-3">
                <p className="truncate font-[600] text-ink group-hover:text-navy">{x.name}</p>
                <p className="mt-0.5 font-bold text-navy tabular-nums">{x.price}</p>
                <p className="mt-0.5 truncate text-[14px] text-muted">{x.sub}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
