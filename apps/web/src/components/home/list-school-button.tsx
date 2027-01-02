import { CLAIM_LIST } from '@/components/layout/claim-list';
import { ArrowRight, School } from 'lucide-react';
import Link from 'next/link';

/**
 * Phones: "Claim / List my school" under the search of the home page, a small pill (owner, 2026-12-29: "make it small"). Wider
 * screens have it in the menu. A light runs round its edge, the school hops and the arrow points on (globals.css,
 * .list-cta); all of it stands still with "reduce motion".
 */
export function ListSchoolButton() {
  return (
    <Link href="/register?type=SCHOOL_ADMIN" className="list-cta mx-auto mt-3 md:hidden">
      <span className="list-cta-in">
        <School className="list-cta-school size-[18px] shrink-0" strokeWidth={2.4} aria-hidden />
        <span className="text-[15.5px] leading-none font-[800] tracking-[-0.01em]">{CLAIM_LIST}</span>
        <ArrowRight className="list-cta-arrow size-[18px] shrink-0" strokeWidth={2.4} aria-hidden />
      </span>
    </Link>
  );
}
