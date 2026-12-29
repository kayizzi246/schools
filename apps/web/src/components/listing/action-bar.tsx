import { cn } from '@/lib/utils';

/**
 * The floating bar at the bottom of a profile on phones and tablets (owner, 2026-12-29: responsive). A rounded card
 * with the price on the left and the buttons on the right. It fits every width: with three buttons the price shows from
 * 640px, and on narrow screens the WhatsApp button is only its icon. Low screens (a phone on its side) get a lower bar.
 * `contact-bar` (globals.css) lifts the compare tab and the back-to-top button above it.
 */
export function ActionBar({
  label,
  price,
  note,
  crowded,
  hidden = false,
  children,
}: {
  /** Name for screen readers. */
  label: string;
  price?: string | null;
  note?: string;
  /** Three buttons: no room for the price on a phone. */
  crowded?: boolean;
  /** Slid out of sight. */
  hidden?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <div aria-hidden className="h-[84px] lg:hidden" />
      <nav
        aria-label={label}
        inert={hidden}
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 px-[max(10px,env(safe-area-inset-left))] pb-[max(10px,env(safe-area-inset-bottom))] transition-transform duration-200 motion-reduce:transition-none lg:hidden',
          hidden ? 'translate-y-full' : 'contact-bar translate-y-0',
        )}
      >
        <div className="mx-auto flex w-full max-w-[640px] items-center gap-2 rounded-[18px] border border-line bg-white p-2 shadow-[0_14px_34px_-12px_rgb(5_42_27/0.45)] [@media(max-height:430px)]:p-1.5">
          {price && (
            <p className={cn('min-w-0 flex-1 pl-2 leading-tight', crowded && 'max-sm:hidden')}>
              <span className="block truncate text-[12.5px] font-semibold text-muted">{note}</span>
              <span className="block truncate text-[15.5px] font-extrabold text-ink tabular-nums min-[400px]:text-[17px]">
                {price}
              </span>
            </p>
          )}
          <div
            className={cn(
              'flex gap-2',
              crowded || !price ? 'flex-1 sm:flex-none' : 'shrink-0',
              !price && 'sm:flex-1',
            )}
          >
            {children}
          </div>
        </div>
      </nav>
    </>
  );
}

/** A button of the bar. Add its colours. */
export const barBtn =
  'inline-flex min-h-12 min-w-12 flex-1 items-center sm:flex-auto justify-center gap-1.5 rounded-[12px] px-3 text-[15px] font-bold whitespace-nowrap min-[400px]:px-4 min-[400px]:text-[16px] focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none active:scale-[.98] motion-reduce:active:scale-100 [@media(max-height:430px)]:min-h-11';
/** The words of a button that is only an icon on narrow screens; screen readers always hear them. */
export const barWords = 'max-[459px]:sr-only';
