import { BadgeCheck, GitCompareArrows, MessageSquare, Star } from 'lucide-react';
import { label, labels, ugx } from '@/lib/format';

interface BoardSchool {
  name: string;
  district: string;
  levels: string[];
  feesFrom: number | null;
  rating: number;
  reviewCount: number;
  imageUrl: string | null;
}
interface BoardMaterial {
  title: string;
  type: string;
  priceUGX: number;
  subject?: string;
}

const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');

/**
 * Decorative "product board" for the home hero: a window showing what parents do here (verified schools, fees,
 * compare, enquiries, materials), filled with real listings. Hidden from assistive tech: the same content is
 * reachable through search and the sections below.
 */
export function HeroBoard({ schools, material }: { schools: BoardSchool[]; material?: BoardMaterial }) {
  const [a, b] = schools;
  return (
    <div aria-hidden className="relative select-none">
      <div className="overflow-hidden rounded-[14px] border border-line bg-page shadow-[0_24px_60px_-20px_rgba(9,30,108,0.35)]">
        <div className="flex items-center gap-2 border-b border-line bg-white px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 font-display text-sm font-bold text-navy">My shortlist</span>
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-1 text-[11px] font-semibold text-white">
            <GitCompareArrows className="size-3" /> Compare 2
          </span>
        </div>
        <div className="grid grid-cols-[1.1fr_1fr] gap-3 p-4">
          {[a, b].filter(Boolean).map((s, i) => (
            <div
              key={s!.name}
              className={`rounded-[12px] border border-line bg-white p-3 ${i === 1 ? 'mt-8' : ''}`}
            >
              <div
                className={`grid h-20 place-items-center rounded-[9px] font-display text-2xl font-extrabold ${
                  i === 0 ? 'bg-navy text-white' : 'bg-orange text-navy'
                }`}
                style={
                  s!.imageUrl
                    ? { backgroundImage: `url(${s!.imageUrl})`, backgroundSize: 'cover' }
                    : undefined
                }
              >
                {!s!.imageUrl && initials(s!.name)}
              </div>
              <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-ok">
                <BadgeCheck className="size-3.5" /> Verified
              </p>
              <p className="font-display text-[13px] leading-tight font-bold text-ink">{s!.name}</p>
              <p className="text-[11px] text-muted">
                {s!.district} · {labels(s!.levels.slice(0, 2))}
              </p>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="font-bold text-ink">
                  {s!.feesFrom ? `From ${ugx(s!.feesFrom)}` : 'Fees on request'}
                </span>
                {s!.reviewCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-muted">
                    <Star className="size-3 fill-orange text-orange" /> {s!.rating.toFixed(1)}
                  </span>
                )}
              </div>
            </div>
          ))}
          <div className="col-span-2 rounded-[12px] border border-line bg-white p-3">
            <p className="font-display text-[12px] font-bold text-navy">Your filters</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['Wakiso', 'Primary', 'Boarding', 'Up to UGX 1,000,000', 'Mixed'].map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-line bg-page px-2 py-0.5 text-[11px] text-ink"
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Floating cards, like notes pinned on a board. */}
      <div className="absolute -right-6 -bottom-16 w-60 rounded-[12px] border border-line bg-white p-3 shadow-xl">
        <p className="flex items-center gap-1.5 font-display text-[12px] font-bold text-navy">
          <MessageSquare className="size-3.5" /> Enquiry
        </p>
        <p className="mt-2 rounded-[9px] bg-page px-2.5 py-1.5 text-[11px] text-ink">
          Do you have places in P.1 next term?
        </p>
        <p className="mt-1.5 ml-6 rounded-[9px] bg-navy px-2.5 py-1.5 text-[11px] text-white">
          Yes — interviews are on Saturday at 9am.
        </p>
      </div>
      {material && (
        <div className="absolute -top-6 -right-6 w-48 rotate-2 rounded-[12px] border border-line bg-white p-3 shadow-xl">
          <span className="rounded-full bg-violet-bg px-2 py-0.5 text-[10px] font-semibold text-violet">
            {label(material.type)}
          </span>
          <p className="mt-1.5 font-display text-[12px] leading-tight font-bold text-ink">{material.title}</p>
          <p className="mt-1 text-[11px] font-bold">
            {material.priceUGX === 0 ? <span className="text-ok">Free</span> : ugx(material.priceUGX)}
          </p>
        </div>
      )}
    </div>
  );
}
