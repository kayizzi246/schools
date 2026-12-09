import { ugx } from './format';

/** What a bursary covers, in one short phrase ("Full fees", "50% of fees", "UGX 500,000 a year"). */
export function coverText(b: { cover: string; percentOff: number | null; amountUGX: number | null }) {
  if (b.cover === 'FULL') return 'Full fees';
  const parts = [
    b.percentOff ? `${b.percentOff}% of fees` : null,
    b.amountUGX ? `${ugx(b.amountUGX)} a year` : null,
  ];
  return parts.filter(Boolean).join(' or ') || 'Part of the fees';
}
