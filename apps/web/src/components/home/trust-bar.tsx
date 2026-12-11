import { BadgeCheck, MessageCircle, Wallet } from 'lucide-react';
import { CountUp } from '@/components/motion/count-up';
import type { HomeData } from './types';

/** Under the hero: how much is listed, and the three promises that make parents trust the site. */
export function TrustBar({ counts }: { counts?: HomeData['counts'] }) {
  const stats = counts
    ? [
        { n: counts.schools, label: 'verified schools' },
        { n: counts.institutions, label: 'universities & colleges' },
        { n: counts.programmes, label: 'courses' },
        { n: counts.materials, label: 'study materials' },
      ].filter((s) => s.n > 0)
    : [];
  const promises = [
    { Icon: BadgeCheck, text: 'Every listing checked by our team' },
    { Icon: Wallet, text: 'Real fees, per term' },
    { Icon: MessageCircle, text: 'Talk to the school on WhatsApp' },
  ];
  return (
    <section aria-label="Why parents use us" className="border-b border-line bg-white">
      <div className="container-page grid gap-4 py-5 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-10">
        {stats.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap">
            {stats.map((s) => (
              <div key={s.label} className="flex items-baseline gap-1.5">
                <dt className="sr-only">{s.label}</dt>
                <dd className="text-[22px] leading-none font-extrabold text-navy tabular-nums">
                  <CountUp value={s.n} />
                </dd>
                <span aria-hidden className="text-[13.5px] font-medium text-muted">
                  {s.label}
                </span>
              </div>
            ))}
          </dl>
        )}
        <ul className="flex flex-wrap gap-2 lg:justify-end">
          {promises.map(({ Icon, text }) => (
            <li
              key={text}
              className="inline-flex min-h-9 items-center gap-2 rounded-full bg-ok-bg px-3.5 text-[13.5px] font-semibold text-ok"
            >
              <Icon className="size-4" aria-hidden /> {text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
