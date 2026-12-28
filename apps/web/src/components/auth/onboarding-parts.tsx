'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, ImagePlus, MapPin, type LucideIcon } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { CATEGORY_OPTIONS, CURRICULUM_OPTIONS, label } from '@edu/shared';
import { AuthHeading, authSubmit } from '@/components/auth/auth-ui';
import { buttonVariants } from '@/components/ui/button';
import { FieldError } from '@/components/ui/input';
import { listingOf, type SignUp } from '@/lib/onboarding';
import { cn } from '@/lib/utils';

/** A few large choices: real radio or tick boxes, so arrow keys and screen readers work. */
export function Choices({
  name,
  legend,
  hideLegend,
  many,
  value,
  onChange,
  options,
  error,
  className = 'grid grid-cols-2 gap-2.5',
}: {
  name: string;
  legend: string;
  hideLegend?: boolean;
  many?: boolean;
  value: string[];
  onChange: (v: string[]) => void;
  options: { value: string; label: string; icon?: LucideIcon }[];
  error?: string;
  className?: string;
}) {
  const toggle = (v: string) => {
    if (!many) return [v];
    return value.includes(v) ? value.filter((x) => x !== v) : [...value, v];
  };
  return (
    <fieldset>
      <legend className={hideLegend ? 'sr-only' : 'mb-2 text-sm font-semibold text-ink'}>{legend}</legend>
      <div className={className}>
        {options.map((o) => (
          <label key={o.value} className={cn('ob-choice', o.icon && 'has-icon')}>
            <input
              type={many ? 'checkbox' : 'radio'}
              name={name}
              value={o.value}
              checked={value.includes(o.value)}
              onChange={() => onChange(toggle(o.value))}
              className="sr-only"
            />
            {o.icon && <o.icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />}
            <span className="min-w-0">{o.label}</span>
            {o.icon && (
              <Check className="ob-tick ml-auto size-[18px] shrink-0" strokeWidth={2.5} aria-hidden />
            )}
          </label>
        ))}
      </div>
      <FieldError>{error}</FieldError>
    </fieldset>
  );
}

/** The last screen: what is ready, and the few things left to do. */
export function Done({ f, home, saved }: { f: SignUp; home: string; saved: boolean }) {
  const reduce = useReducedMotion();
  const first = f.name.trim().split(/\s+/)[0];
  const listing = listingOf(f);
  let todo: string[] = [];
  if (listing)
    todo = [
      saved
        ? listing.kind === 'school'
          ? 'Add your phone and address'
          : 'Add a description and phone number'
        : 'Fill in the details once more',
      listing.kind === 'school' ? 'Add photos and your fees' : 'Add photos and your courses',
      'Send it to us. We check it, then it goes live',
    ];
  let text = 'Your account is ready.';
  if (listing && saved) text = `${f.listingName.trim()} is saved as a draft. Three things left:`;
  else if (listing) text = 'Your account is ready, but we could not save the details of your page.';
  else if (todo.length) text = 'Your account is ready. This is what comes next.';
  return (
    <div>
      <motion.span
        aria-hidden
        initial={reduce ? false : { scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="mb-5 grid size-16 place-items-center rounded-full bg-[#dff3e6] text-[#1d6b37]"
      >
        <Check className="size-8" strokeWidth={2.5} />
      </motion.span>
      <AuthHeading title={first ? `You are in, ${first}` : 'You are in'} text={text} />
      {todo.length > 0 && (
        <ol className="mt-5 space-y-3">
          {todo.map((t, i) => (
            <li key={t} className="flex items-center gap-3.5 text-[17px] text-ink">
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-full bg-[#e6f4ea] text-[15px] font-semibold text-[#14532d]"
              >
                {i + 1}
              </span>
              {t}
            </li>
          ))}
        </ol>
      )}
      {/* A full page load, so every part of the site sees the new login. */}
      <a href={home} className={cn(buttonVariants({ variant: 'navy' }), authSubmit, 'mt-6')}>
        {f.role === 'LEARNER' ? 'Start looking' : 'Open my dashboard'}
        <ArrowRight className="size-5" aria-hidden />
      </a>
    </div>
  );
}

/** Their page, growing while they answer: takes the place of the photo on the green side (computers only). */
export function LivePage({ f, district }: { f: SignUp; district?: string }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const reduce = useReducedMotion();
  useEffect(() => setSlot(document.getElementById('auth-live')), []);
  if (!slot) return null;
  const school = f.role === 'SCHOOL_ADMIN';
  const chips = school
    ? [
        f.schoolType && label(f.schoolType),
        CATEGORY_OPTIONS.find((o) => o.value === f.category)?.label,
        // UNEB is chosen for them: shown once they are at that question.
        f.category && CURRICULUM_OPTIONS.find((o) => o.value === f.curriculum)?.label,
      ]
    : [f.type && label(f.type)];
  return createPortal(
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
      className="w-[min(100%,440px)]"
    >
      <div className="overflow-hidden rounded-[18px] bg-white text-ink">
        <div className="relative grid h-44 place-items-center bg-[#dff3e6] text-[#14532d]">
          <span className="flex flex-col items-center gap-2 text-[15px]">
            <ImagePlus className="size-8" strokeWidth={1.5} aria-hidden /> Your photo goes here
          </span>
          <span className="absolute top-3.5 left-3.5 rounded-full bg-[#fdf0df] px-3 py-1 text-[13.5px] font-semibold text-[#8a4b00]">
            Draft
          </span>
        </div>
        <div className="p-4">
          <p
            className={cn(
              'font-heading text-[24px] leading-tight font-[800] tracking-[-0.02em] break-words',
              !f.listingName.trim() && 'text-muted',
            )}
          >
            {f.listingName.trim() || (school ? 'Your school' : 'Your institution')}
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-[15.5px] text-muted">
            <MapPin className="size-4" aria-hidden /> {district ? `${district}, Uganda` : 'Your district'}
          </p>
          <ul className="mt-3 flex min-h-8 flex-wrap gap-2">
            {chips.filter(Boolean).map((c) => (
              <motion.li
                key={c}
                initial={reduce ? false : { scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="rounded-full bg-[#e6f4ea] px-3 py-1 text-[14px] font-medium text-[#14532d]"
              >
                {c}
              </motion.li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-5 text-[18px] leading-snug font-bold text-white">Your page, as you build it</p>
      <p className="mt-1 text-[14.5px] leading-relaxed text-white/85">
        Only you can see it until our team has checked it.
      </p>
    </motion.div>,
    slot,
  );
}
