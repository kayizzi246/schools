import {
  BadgeCheck,
  BarChart3,
  Bell,
  Heart,
  Home,
  Inbox,
  LayoutList,
  MapPin,
  MessageSquare,
  Sparkles,
  Star,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Drawings for the "For schools" page: example screens of the dashboard and a listing, drawn in HTML/CSS (no
 * pictures, so they cost phones nothing to load). They are decoration (aria-hidden) and say "Example" so nobody
 * reads them as real figures.
 */

/** Four-pointed sparkle, in the current text colour. */
export function Sparkle({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn('pointer-events-none', className)}>
      <path
        fill="currentColor"
        d="M12 0C12.7 6.4 17.6 11.3 24 12C17.6 12.7 12.7 17.6 12 24C11.3 17.6 6.4 12.7 0 12C6.4 11.3 11.3 6.4 12 0Z"
      />
    </svg>
  );
}

/** A word with a hand-drawn orange line under it. */
export function Swoosh({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative inline-block whitespace-nowrap">
      {children}
      <svg
        aria-hidden
        viewBox="0 0 120 12"
        preserveAspectRatio="none"
        className="absolute -bottom-1.5 left-0 h-[9px] w-full text-orange"
      >
        <path
          d="M2 9 C 30 2, 70 2, 118 7"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

function Example({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'rounded-full bg-black/5 px-2 py-0.5 text-[9px] font-bold tracking-wide text-muted uppercase',
        className,
      )}
    >
      Example
    </span>
  );
}

const ENQUIRIES = [
  { who: 'AN', q: 'Is there boarding for P5?', tag: 'New', tone: 'bg-[#fdf0df] text-[#8a4b00]' },
  { who: 'JK', q: 'Fees for Senior One', tag: 'Replied', tone: 'bg-[#e7e2fb] text-[#4b2fa3]' },
  { who: 'MS', q: 'When is the visiting day?', tag: 'New', tone: 'bg-[#fdf0df] text-[#8a4b00]' },
  { who: 'PO', q: 'Do you offer transport?', tag: 'Replied', tone: 'bg-[#e7e2fb] text-[#4b2fa3]' },
];

const BARS = [38, 62, 45, 80, 56, 92, 70];

/** Phone showing the school's inbox. */
export function PhoneInbox({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'w-[230px] rounded-[30px] bg-white p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,.6)] ring-1 ring-black/10',
        className,
      )}
    >
      <div className="rounded-[24px] bg-[#f4f6f9] p-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[9px] text-muted">Your school</p>
            <p className="text-[12px] font-[800] text-ink">Welcome back</p>
          </div>
          <Bell className="size-3.5 text-navy" />
        </div>
        <div className="mt-2.5 rounded-[14px] bg-orange p-3 text-on-orange">
          <p className="text-[9px] font-semibold">Messages from parents</p>
          <p className="mt-0.5 text-[22px] leading-none font-[900]">Inbox</p>
          <div className="mt-2.5 flex justify-between text-[8.5px] font-bold">
            {[
              [Inbox, 'Inbox'],
              [MessageSquare, 'Reply'],
              [BarChart3, 'Stats'],
            ].map(([Icon, label]) => {
              const I = Icon as typeof Inbox;
              return (
                <span key={label as string} className="flex flex-col items-center gap-1">
                  <span className="grid size-7 place-items-center rounded-full bg-[#100e0f] text-orange">
                    <I className="size-3.5" />
                  </span>
                  {label as string}
                </span>
              );
            })}
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <p className="text-[10px] font-[800] text-ink">Latest messages</p>
          <Example />
        </div>
        <ul className="mt-1.5 space-y-1.5">
          {ENQUIRIES.map((e) => (
            <li key={e.q} className="flex items-center gap-2 rounded-[10px] bg-white px-2 py-1.5">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy text-[8px] font-bold text-white">
                {e.who}
              </span>
              <span className="min-w-0 flex-1 truncate text-[9.5px] font-semibold text-ink">{e.q}</span>
              <span className={cn('rounded-full px-1.5 py-0.5 text-[7.5px] font-bold', e.tone)}>{e.tag}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex justify-around border-t border-[#e3e8ee] pt-2 text-muted">
          <Home className="size-3.5 text-navy" />
          <Inbox className="size-3.5" />
          <BarChart3 className="size-3.5" />
          <LayoutList className="size-3.5" />
        </div>
      </div>
    </div>
  );
}

/** Phone showing a school's public page. */
export function PhoneListing({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'w-[220px] rounded-[30px] bg-[#100e0f] p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,.55)]',
        className,
      )}
    >
      <div className="overflow-hidden rounded-[24px] bg-white">
        <div className="relative h-24 bg-[linear-gradient(135deg,#14532d,#2a7a4f_60%,#5fc48a)]">
          <Example className="absolute top-2 right-2 bg-white/85" />
          <span className="absolute -bottom-5 left-3 grid size-11 place-items-center rounded-[12px] bg-white text-[13px] font-[900] text-navy ring-2 ring-white">
            YS
          </span>
        </div>
        <div className="px-3 pt-7 pb-3">
          <p className="text-[12px] font-[900] text-ink">Your School Name</p>
          <p className="mt-0.5 flex items-center gap-1 text-[9px] text-muted">
            <MapPin className="size-2.5" /> Your town, district
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            <span className="flex items-center gap-0.5 rounded-full bg-[#dff3e6] px-1.5 py-0.5 text-[8px] font-bold text-[#1d6b37]">
              <BadgeCheck className="size-2.5" /> Verified
            </span>
            <span className="rounded-full bg-[#f4f6f9] px-1.5 py-0.5 text-[8px] font-semibold text-ink">
              Day
            </span>
            <span className="rounded-full bg-[#f4f6f9] px-1.5 py-0.5 text-[8px] font-semibold text-ink">
              Boarding
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            {['Fees per term', 'Admissions', 'Photos', 'Reviews'].map((t) => (
              <span
                key={t}
                className="rounded-[8px] bg-[#f4f6f9] px-2 py-1.5 text-[8.5px] font-semibold text-ink"
              >
                {t}
              </span>
            ))}
          </div>
          <div className="mt-2.5 flex gap-1.5">
            <span className="grid size-7 place-items-center rounded-[8px] ring-1 ring-[#e3e8ee]">
              <Heart className="size-3 text-navy" />
            </span>
            <span className="flex-1 rounded-[8px] bg-orange py-1.5 text-center text-[9px] font-bold text-on-orange">
              Ask the school
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Small bar chart card. */
export function StatsCard({ className, dark, tall }: { className?: string; dark?: boolean; tall?: boolean }) {
  return (
    <div
      aria-hidden
      className={cn(
        'rounded-[14px] p-3',
        dark ? 'bg-[#100e0f] text-white' : 'bg-white text-ink ring-1 ring-[#e3e8ee]',
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-[800]">Listing views</p>
        <Example className={dark ? 'bg-white/10 text-white/85' : undefined} />
      </div>
      <div className={cn('mt-2 flex items-end gap-1.5', tall ? 'h-40' : 'h-20')}>
        {BARS.map((h, i) => (
          <span key={i} className="flex h-full flex-1 items-end gap-0.5">
            <span className="w-full rounded-t-[3px] bg-navy" style={{ height: `${h}%` }} />
            <span
              className="w-full rounded-t-[3px] bg-orange"
              style={{ height: `${Math.round(h * 0.55)}%` }}
            />
          </span>
        ))}
      </div>
      <div className={cn('mt-2 flex gap-3 text-[8.5px]', dark ? 'text-white/85' : 'text-muted')}>
        <span className="flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-navy ring-1 ring-white/40" /> Views
        </span>
        <span className="flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-orange" /> Messages
        </span>
      </div>
    </div>
  );
}

const SIDE = [
  [Home, 'Overview'],
  [LayoutList, 'My listing'],
  [Inbox, 'Messages'],
  [Star, 'Reviews'],
  [Sparkles, 'Plans'],
] as const;

/** Phone showing the statistics page. */
export function PhoneStats({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'w-[220px] rounded-[30px] bg-white p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,.6)] ring-1 ring-black/10',
        className,
      )}
    >
      <div className="space-y-2.5 rounded-[24px] bg-[#f4f6f9] p-3">
        <p className="text-[12px] font-[800] text-ink">Statistics</p>
        <StatsCard />
        <div className="rounded-[14px] bg-[#100e0f] p-3 text-white">
          <p className="text-[10px] font-[800]">Tips to get more messages</p>
          <p className="mt-1 text-[8.5px] text-white/85">Add fees, photos and your admissions dates.</p>
          <span className="mt-2 inline-block rounded-[7px] bg-orange px-2 py-1 text-[8.5px] font-bold text-on-orange">
            Edit listing
          </span>
        </div>
      </div>
    </div>
  );
}

/** Wide dashboard screen: menu, statistics and inbox. */
export function DashboardMock() {
  return (
    <div
      aria-hidden
      className="grid gap-3 rounded-[20px] bg-white p-3 shadow-[0_30px_80px_-30px_rgba(16,14,15,.35)] ring-1 ring-black/5 sm:p-4 md:grid-cols-[150px_minmax(0,1fr)_220px]"
    >
      {/* menu */}
      <div className="max-md:hidden">
        <p className="flex items-center gap-1.5 px-2 text-[12px] font-[900] text-ink">
          <span className="size-3 rounded-[4px] bg-orange" /> Dashboard
        </p>
        <ul className="mt-4 space-y-1">
          {SIDE.map(([Icon, label], i) => (
            <li
              key={label}
              className={cn(
                'flex items-center gap-2 rounded-[9px] px-2 py-2 text-[11px] font-semibold',
                i === 2 ? 'bg-[#100e0f] text-white' : 'text-muted',
              )}
            >
              <Icon className={cn('size-3.5', i === 2 && 'text-orange')} /> {label}
            </li>
          ))}
        </ul>
        <div className="mt-6 rounded-[12px] bg-[#f4f6f9] p-3 text-center">
          <span className="mx-auto grid size-9 place-items-center rounded-[10px] bg-orange text-on-orange">
            <Sparkles className="size-4" />
          </span>
          <p className="mt-2 text-[10px] font-[800] text-ink">Get Featured</p>
          <p className="mt-0.5 text-[8.5px] text-muted">Labelled, in matching searches</p>
        </div>
      </div>

      {/* middle */}
      <div className="min-w-0 rounded-[14px] bg-[#f4f6f9] p-3">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-[900] text-ink">Overview</p>
          <Example />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            [BarChart3, 'Views'],
            [Heart, 'Saves'],
            [MessageSquare, 'Messages'],
          ].map(([Icon, label], i) => {
            const I = Icon as typeof Inbox;
            return (
              <div
                key={label as string}
                className={cn(
                  'rounded-[12px] p-2.5',
                  i === 0 ? 'bg-[#100e0f] text-white' : 'bg-white text-ink',
                )}
              >
                <I className={cn('size-4', i === 0 ? 'text-orange' : 'text-navy')} />
                <p className="mt-3 text-[10px] font-[800]">{label as string}</p>
                <span
                  className={cn('mt-1.5 block h-1.5 rounded-full', i === 0 ? 'bg-orange' : 'bg-navy/70')}
                  style={{ width: `${[78, 52, 64][i]}%` }}
                />
              </div>
            );
          })}
        </div>
        <StatsCard className="mt-2" />
      </div>

      {/* inbox */}
      <div className="min-w-0 rounded-[14px] p-1 max-sm:hidden">
        <p className="text-[12px] font-[900] text-ink">Latest messages</p>
        <ul className="mt-3 space-y-2">
          {ENQUIRIES.map((e) => (
            <li key={e.q} className="flex items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#dff3e6] text-[9px] font-bold text-[#1d6b37]">
                {e.who}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[10px] font-semibold text-ink">{e.q}</span>
                <span className="text-[8.5px] text-muted">Parent</span>
              </span>
              <span className={cn('rounded-full px-1.5 py-0.5 text-[8px] font-bold', e.tone)}>{e.tag}</span>
            </li>
          ))}
        </ul>
        <span className="mt-4 block rounded-[9px] bg-orange py-2 text-center text-[10px] font-bold text-on-orange">
          Reply
        </span>
      </div>
    </div>
  );
}
