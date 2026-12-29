/**
 * The one heading of the home page (owner, 2026-12-29: "uniform"): the same size, weight and place for every block, with
 * one or two words in green on the orange stroke of the page's title.
 */
export function HomeHeading({
  id,
  before,
  mark,
  after,
}: {
  id: string;
  before?: string;
  mark: string;
  after?: string;
}) {
  return (
    <h2
      id={id}
      className="text-center text-[28px] leading-[1.15] font-[900] tracking-[-0.035em] text-balance text-[#111111] md:text-[38px]"
    >
      {before && `${before} `}
      <span className="relative inline-block whitespace-nowrap text-navy">
        {mark}
        <svg
          aria-hidden
          viewBox="0 0 300 14"
          preserveAspectRatio="none"
          className="absolute inset-x-0 -bottom-[0.14em] h-[0.2em] w-full text-orange"
        >
          <path
            d="M3 9.5C60 3.5 150 1.8 297 6.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {after && ` ${after}`}
    </h2>
  );
}

/** The one card, icon tile and button of the home page. */
export const homeCard = 'rounded-[20px] bg-white ring-1 ring-[#e6e9e3] shadow-[0_1px_2px_rgb(16_24_40/0.04)]';
export const homeIcon =
  'grid size-12 shrink-0 place-items-center rounded-[14px] bg-[#e6f4ea] text-[#14532d] md:size-14';
export const homeButton =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-orange px-6 text-[16px] font-[700] text-on-orange transition-colors hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none';
