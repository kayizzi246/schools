import Link from 'next/link';
import { ArrowRight, MessageCircle, Scale, Search } from 'lucide-react';

const STEPS = [
  {
    Icon: Search,
    title: 'Find',
    text: 'Pick the level and the district. Every school and college here was checked by our team.',
  },
  {
    Icon: Scale,
    title: 'Compare',
    text: 'See fees per term, photos, UNEB results and parent reviews side by side, up to 3 at a time.',
  },
  {
    Icon: MessageCircle,
    title: 'Talk to them',
    text: 'Send a message or chat on WhatsApp. Schools reply to you directly, for free.',
  },
];

/** Three plain steps so a first-time parent knows what the site does and where to start. */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="container-page pt-12 md:pt-16">
      <div className="text-center">
        <h2 id="how-title" className="text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">
          Choose a school in three steps
        </h2>
        <p className="mt-2 text-[15.5px] text-muted">No forms, no agents. You talk to the school yourself.</p>
      </div>
      <ol className="mt-8 grid gap-4 md:grid-cols-3">
        {STEPS.map(({ Icon, title, text }, i) => (
          <li
            key={title}
            className="relative overflow-hidden rounded-[16px] border border-line bg-white p-5 transition-shadow hover:shadow-[0_12px_32px_-14px_rgba(20,83,45,0.35)] md:p-6"
          >
            <span
              aria-hidden
              className="absolute -top-3 -right-1 text-[88px] leading-none font-black text-navy/[0.05] select-none"
            >
              {i + 1}
            </span>
            <span className="grid size-12 place-items-center rounded-[12px] bg-navy text-[#ffc46e]">
              <Icon className="size-6" aria-hidden />
            </span>
            <h3 className="mt-4 text-[18px] font-extrabold text-ink">
              <span className="sr-only">Step {i + 1}: </span>
              {title}
            </h3>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/schools"
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-orange px-6 text-[15px] font-bold text-on-orange hover:bg-orange-hover"
        >
          Find a school <ArrowRight className="size-4" aria-hidden />
        </Link>
        <Link
          href="/institutions"
          className="inline-flex min-h-12 items-center gap-2 rounded-full border border-navy/25 bg-white px-6 text-[15px] font-bold text-navy hover:bg-page"
        >
          Find a university or college
        </Link>
      </div>
    </section>
  );
}
