import { BookOpen, GraduationCap, Home, Search, School, Star, User } from 'lucide-react';
import type { ReactNode } from 'react';
import { initials, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

export type PhoneSchool = { name: string; district: string; feesFrom: number | null; rating: number };

/** Phone frame (decorative illustration of the app; the real content is on the page itself). */
export function PhoneFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'relative aspect-[9/19] w-[220px] rounded-[38px] bg-[#0b0f1c] p-[7px] shadow-[0_40px_60px_-30px_rgba(9,30,108,.6)] ring-1 ring-black/40',
        className,
      )}
    >
      <div className="relative h-full overflow-hidden rounded-[31px] bg-white">
        <span className="absolute top-2 left-1/2 z-10 h-[18px] w-[70px] -translate-x-1/2 rounded-full bg-black" />
        {children}
      </div>
    </div>
  );
}

/** App screen: greeting, search box and a short list of real schools. */
export function SearchScreen({ schools }: { schools: PhoneSchool[] }) {
  return (
    <div className="flex h-full flex-col text-[9px] leading-tight">
      <div className="bg-navy px-3 pt-9 pb-4 text-white">
        <p className="font-display text-[11px] font-bold">Good morning</p>
        <p className="text-white/70">Find the right school</p>
        <div className="mt-3 flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1.5 text-muted">
          <Search className="size-3" />
          Primary boarding, Wakiso
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[8px]">
          {[
            [School, 'Schools'],
            [GraduationCap, 'Colleges'],
            [BookOpen, 'Materials'],
            [Star, 'Top rated'],
          ].map(([Icon, l]) => {
            const I = Icon as typeof School;
            return (
              <span key={l as string} className="grid gap-1">
                <span className="mx-auto grid size-7 place-items-center rounded-lg bg-white/12">
                  <I className="size-3.5" />
                </span>
                {l as string}
              </span>
            );
          })}
        </div>
      </div>
      <div className="flex-1 space-y-2 px-3 py-3">
        <p className="font-display text-[10px] font-bold text-ink">Popular near you</p>
        {schools.slice(0, 4).map((s) => (
          <div key={s.name} className="flex items-center gap-2 rounded-lg border border-line p-1.5">
            <span className="grid size-6 shrink-0 place-items-center rounded-md bg-cream text-[8px] font-bold text-navy">
              {initials(s.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-ink">{s.name}</span>
              <span className="block truncate text-muted">{s.district}</span>
            </span>
            <span className="shrink-0 text-right font-semibold text-orange-text">
              {s.feesFrom ? ugx(s.feesFrom).replace('UGX ', '') : ''}
            </span>
          </div>
        ))}
      </div>
      <div className="flex justify-around border-t border-line py-2 text-muted">
        <Home className="size-3.5 text-navy" />
        <Search className="size-3.5" />
        <BookOpen className="size-3.5" />
        <User className="size-3.5" />
      </div>
    </div>
  );
}

/** App screen: welcome slide in the brand colours. */
export function WelcomeScreen({ count }: { count: number }) {
  return (
    <div className="flex h-full flex-col bg-navy px-4 pt-10 pb-5 text-white">
      <div className="relative mt-4 rounded-2xl bg-orange p-3 text-navy shadow-lg">
        <p className="font-display text-[9px] font-bold tracking-wide">VERIFIED</p>
        <p className="mt-6 font-display text-[18px] font-extrabold">{count.toLocaleString('en-UG')}</p>
        <p className="text-[9px] font-semibold">schools checked by our team</p>
      </div>
      <div className="mt-auto">
        <p className="font-display text-[14px] leading-snug font-bold">
          Find, compare
          <br />
          and enquire
        </p>
        <p className="mt-1.5 text-[8px] text-white/70">
          Fees, reviews and admissions for schools, universities and colleges across Uganda.
        </p>
        <div className="mt-4 flex items-center justify-between text-[8px]">
          <span className="flex gap-1">
            <span className="h-1 w-4 rounded-full bg-orange" />
            <span className="size-1 rounded-full bg-white/40" />
            <span className="size-1 rounded-full bg-white/40" />
          </span>
          <span className="font-semibold text-orange">Continue →</span>
        </div>
      </div>
    </div>
  );
}
