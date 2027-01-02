import { ArrowRight } from 'lucide-react';
import { ClaimAnimation } from '@/components/search/claim-animation';

/** Fewer than this says nothing good about the page. */
const MANY = 5;

/**
 * "Is this your school?" on a public page that nobody runs yet (owner, 2026-12-30): a moving picture, how many people
 * opened the page, and one button straight to its phone numbers. Gone as soon as somebody has claimed it.
 */
export function ClaimPageCard({
  kind,
  id,
  views,
  className,
}: {
  kind: 'school' | 'institution';
  id: string;
  views: number;
  className?: string;
}) {
  return (
    <section aria-label={`Claim this ${kind}`} data-testid="claim-page" className={className}>
      <div className="overflow-hidden rounded-[14px] border border-line bg-white shadow-[0_8px_24px_-16px_rgba(15,63,34,.35)]">
        <ClaimAnimation scene="page" />
        <div className="p-3.5 text-center">
          <h2 className="text-[19px] leading-snug font-[800] text-ink">Is this your {kind}?</h2>
          {/* The owner's words (2027-01-02); how often it was opened comes under them. */}
          <p className="mt-1 text-[14.5px] leading-snug text-muted">
            Claim it to manage it and update its information: fees, photos etc.
          </p>
          {views >= MANY && (
            <p className="mt-1 text-[14.5px] leading-snug text-muted">
              Opened <b className="text-ink">{views.toLocaleString('en-US')} times</b> this month.
            </p>
          )}
          {/* A plain link: sign-up starts afresh, with this one picked. */}
          <a
            href={`/register?type=${kind === 'school' ? 'SCHOOL_ADMIN' : 'INSTITUTION_ADMIN'}&claim=${id}`}
            rel="nofollow"
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[9px] bg-orange px-2 text-[15px] font-bold text-on-orange transition-colors hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
          >
            Click here to claim it for free <ArrowRight className="size-4 shrink-0" aria-hidden />
          </a>
        </div>
      </div>
    </section>
  );
}
