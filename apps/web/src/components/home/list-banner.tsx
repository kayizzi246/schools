import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { cn } from '@/lib/utils';

/** Navy "List your school for free" banner shown above the footer. The photo is a real listing's cover. */
export function ListBanner({ cover }: { cover?: { imageUrl: string | null } }) {
  return (
    <section aria-label="List your school" className="container-page pt-12 md:pt-16">
      <div className="relative flex min-h-[150px] flex-col overflow-hidden rounded-[18px] border border-white/10 text-white shadow-[0_30px_60px_-30px_rgba(6,20,80,.55)] bg-[linear-gradient(90deg,#0b1f73_0%,#091e6c_45%,#061450_100%)] sm:flex-row sm:items-center">
        {cover && (
          <div className="relative h-36 shrink-0 sm:absolute sm:inset-y-0 sm:left-0 sm:h-auto sm:w-[38%]">
            <ImageOrPlaceholder src={cover.imageUrl} alt="" />
            <span
              aria-hidden
              className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,#091e6c_100%)] sm:bg-[linear-gradient(90deg,transparent_30%,#091e6c_100%)]"
            />
          </div>
        )}
        <div
          className={cn(
            'relative flex flex-1 flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between md:px-10',
            cover && 'sm:ml-[34%]',
          )}
        >
          <div>
            <p className="text-sm font-semibold text-white/70">For schools, universities and colleges</p>
            <p className="mt-1 font-display text-[22px] leading-tight font-extrabold md:text-[28px]">
              List your school <span className="text-orange">for free</span>
              <br className="hidden md:block" /> and reach parents across Uganda
            </p>
          </div>
          <Link
            href="/for-schools"
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-white px-6 font-display text-[14px] font-bold text-navy hover:bg-cream md:self-auto"
          >
            List your school <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
