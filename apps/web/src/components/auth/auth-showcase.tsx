'use client';

import { useEffect, useState } from 'react';
import { BadgeCheck, Check, MessageSquareText, Star } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Logo } from '@/components/layout/logo';
import { cn } from '@/lib/utils';

const SLIDES = [
  {
    tag: 'Verified listings',
    title: 'Every school checked',
    text: 'Our team checks each school, university and college before it goes live, so what you read is real.',
  },
  {
    tag: 'Compare fees',
    title: 'See the fees up front',
    text: 'Fees per term, requirements and boarding costs, class by class. Compare schools side by side.',
  },
  {
    tag: 'Talk to schools',
    title: 'Ask the school directly',
    text: 'Send one enquiry and the school replies to you. Most reply within a day.',
  },
  {
    tag: 'Shortlist',
    title: 'Save your favourites',
    text: 'Keep a shortlist of the schools you like and come back to it from any phone or computer.',
  },
  {
    tag: 'Study materials',
    title: 'Past papers and notes',
    text: 'Free past papers, notes and video lessons for every level, all in one place.',
  },
];

/** A rating chip down the left edge, like the cards in a list. */
function RatingChip({ rating, reviews, className }: { rating: string; reviews: number; className?: string }) {
  return (
    <div className={cn('flex flex-col items-start gap-1', className)}>
      <span className="rounded-full border border-white/25 px-2.5 py-0.5 font-display text-[17px] font-bold text-white/85">
        {rating}
      </span>
      <span className="flex gap-0.5 text-orange">
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} className="size-3.5 fill-current" aria-hidden />
        ))}
      </span>
      <span className="text-[13px] text-white/45">{reviews} reviews</span>
    </div>
  );
}

/**
 * The left panel on login and sign-up: the brand, a few floating cards from the site, and short slides about
 * what an account gives you. Slides change every five seconds; the dots pick one.
 */
export function AuthShowcase({ className }: { className?: string }) {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % SLIDES.length), 5000);
    return () => clearInterval(t);
  }, [reduce, i]);

  const slide = SLIDES[i]!;

  return (
    <div
      className={cn(
        'relative isolate flex flex-col overflow-hidden rounded-[24px] border border-white/10 bg-[linear-gradient(160deg,#1a1230_0%,#0f0b1c_55%,#0b0814_100%)]',
        className,
      )}
    >
      {/* Light from the edges */}
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-24 -z-10 size-96 rounded-full bg-[#7c3aed]/35 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -top-20 -right-16 -z-10 size-72 rounded-full bg-orange/20 blur-3xl"
      />

      {/* The darker strip on the left, with rating chips */}
      <div aria-hidden className="absolute inset-y-0 left-0 w-[30%] border-r border-white/5 bg-black/25">
        <RatingChip
          rating="4.7"
          reviews={83}
          className="absolute top-[22%] left-[22%] -rotate-3 opacity-90"
        />
        <RatingChip
          rating="4.8"
          reviews={545}
          className="absolute top-[40%] left-[12%] -rotate-3 opacity-70"
        />
        <RatingChip
          rating="4.4"
          reviews={474}
          className="absolute top-[57%] left-[4%] -rotate-3 opacity-40"
        />
        <span className="absolute inset-x-0 bottom-0 h-[24%] rounded-t-[40px] bg-gradient-to-t from-[#7c3aed]/70 to-[#7c3aed]/20" />
      </div>

      <div className="relative ml-[30%] flex flex-1 flex-col px-8 pt-10 pb-8 xl:px-12">
        <Logo />

        {/* Floating cards from the site */}
        <div aria-hidden className="relative mt-12 h-[260px]">
          <div className="absolute top-0 -right-16 left-0 -rotate-[2deg] rounded-[18px] border border-white/15 bg-white/[.06] p-5 backdrop-blur-sm">
            <p className="font-display text-[18px] font-semibold text-white/85">Compare fees</p>
            <span className="mt-3 block h-2 w-24 rounded-full bg-gradient-to-r from-orange to-[#ffbf6b]" />
          </div>
          <div className="absolute top-[118px] right-0 left-[-12px] flex items-center justify-between -rotate-[2deg] rounded-[18px] border border-white/10 bg-white/[.04] p-5">
            <div>
              <p className="font-display text-[17px] font-semibold text-white/75">Send an enquiry</p>
              <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-0.5 text-[14px] text-white/70">
                <MessageSquareText className="size-3.5 text-orange" /> Replies in a day
              </span>
            </div>
            <span className="grid size-7 place-items-center rounded-full bg-[#7c3aed]/60 text-white">
              <Check className="size-4" />
            </span>
          </div>
          <div className="absolute top-[222px] right-[-40px] left-[-24px] -rotate-[2deg] text-white/35">
            <p className="font-display text-[22px] font-semibold">Verified schools</p>
            <p className="mt-1 text-[15px]">
              <span className="text-orange/70">Checked by our team</span> before they go live
            </p>
          </div>
        </div>

        {/* The slide */}
        <div className="mt-auto min-h-[230px]" aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.div
              key={i}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
            >
              <p className="inline-flex items-center gap-1.5 text-[14px] font-semibold tracking-wide text-orange uppercase">
                <BadgeCheck className="size-4" aria-hidden /> {slide.tag}
              </p>
              <h2 className="mt-3 font-display text-[34px] leading-[1.15] font-extrabold text-white xl:text-[40px]">
                {slide.title}
              </h2>
              <p className="mt-4 max-w-md text-[16px] leading-relaxed text-white/75">{slide.text}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-8 flex gap-2" role="group" aria-label="Slides">
          {SLIDES.map((s, n) => (
            <button
              key={s.tag}
              type="button"
              onClick={() => setI(n)}
              aria-label={`Show slide ${n + 1}: ${s.title}`}
              aria-current={n === i}
              className={cn(
                'h-2 rounded-full transition-[width,background-color] duration-300',
                n === i ? 'w-6 bg-white' : 'w-2 bg-white/35 hover:bg-white/60',
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
