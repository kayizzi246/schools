import { ArrowRight, Plus, School } from 'lucide-react';
import Link from 'next/link';

/**
 * Phones: "List my school" under the search of the home page (owner, 2026-12-29). Wider screens have it in the menu.
 * A light runs round its edge, the school hops and the arrow points on (globals.css, .list-cta); all of it stands
 * still with "reduce motion".
 */
export function ListSchoolButton() {
  return (
    <Link href="/register?type=SCHOOL_ADMIN" className="list-cta group mx-auto mt-5 max-w-[420px] md:hidden">
      <span className="list-cta-in">
        <span
          aria-hidden
          className="relative grid size-12 shrink-0 place-items-center rounded-[14px] bg-[#0f3f22] text-white"
        >
          <School className="list-cta-school size-6" strokeWidth={2} />
          <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-white text-[#0f3f22]">
            <Plus className="size-3.5" strokeWidth={3.5} />
          </span>
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="block text-[19px] leading-tight font-[900] tracking-[-0.02em]">
            List my school
          </span>
          <span className="block text-[14.5px] leading-snug font-semibold">Free. Parents find you here.</span>
        </span>
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-white/45">
          <ArrowRight className="list-cta-arrow size-5" strokeWidth={2.5} />
        </span>
      </span>
    </Link>
  );
}
