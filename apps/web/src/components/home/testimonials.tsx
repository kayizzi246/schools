import Link from 'next/link';
import { Quote } from 'lucide-react';
import { Reveal } from '@/components/motion/reveal';
import { Stars } from '@/components/ui/stars';
import type { Testimonial } from './types';

/** What parents say: recent 4–5 star reviews with a real comment (moderated, live listings only). */
export function Testimonials({ items }: { items?: Testimonial[] }) {
  const shown = (items ?? []).slice(0, 3);
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="says-title" className="container-page pt-12 md:pt-16">
      <h2
        id="says-title"
        className="text-center text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]"
      >
        What parents say
      </h2>
      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {shown.map((t, i) => (
          <Reveal
            as="li"
            key={t.id}
            delay={i * 0.1}
            className="flex flex-col rounded-[16px] border border-line bg-white p-5 transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_-14px_rgba(20,83,45,0.4)] md:p-6"
          >
            <Quote className="size-7 text-orange" aria-hidden />
            <Stars value={t.rating} />
            <blockquote className="mt-3 line-clamp-5 flex-1 text-[15px] leading-relaxed text-ink">
              {t.comment}
            </blockquote>
            <p className="mt-4 border-t border-line pt-3 text-[13.5px] text-muted">
              <span className="font-bold text-ink">{t.author}</span> about{' '}
              <Link href={t.about.href} className="font-semibold text-navy hover:underline">
                {t.about.name}
              </Link>
            </p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
