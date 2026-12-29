/**
 * Google Analytics 4 events (only when NEXT_PUBLIC_GA_ID is set). Never send personal data: no names, phones,
 * emails or free-text messages — only ids, categories and amounts.
 *
 * Events: search, filter_used, view_listing, shortlist, compare, enquiry_sent, purchase.
 */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

type Params = Record<string, string | number | boolean | undefined | null | object>;
type Gtag = (cmd: 'event', name: string, params?: Params) => void;

export function track(
  event:
    | 'search'
    | 'filter_used'
    | 'view_listing'
    | 'shortlist'
    | 'compare'
    | 'enquiry_sent'
    | 'contact_listing'
    | 'application_sent'
    | 'purchase',
  params: Params = {},
) {
  if (!GA_ID || typeof window === 'undefined') return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  );
  gtag?.('event', event, clean);
}
