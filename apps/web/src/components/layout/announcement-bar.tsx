import Link from 'next/link';
import { ArrowRight, GraduationCap } from 'lucide-react';

/** Thin gradient strip above the header. Keep the message true (no invented offers). */
export function AnnouncementBar() {
  return (
    <div className="bg-[linear-gradient(90deg,#091e6c_0%,#2340c8_55%,#4b2fa3_100%)] text-white">
      <div className="container-page flex min-h-11 items-center justify-center gap-3 py-1.5 text-sm sm:gap-5 sm:text-[15px]">
        <p className="flex items-center gap-2">
          <GraduationCap className="size-5 shrink-0 text-orange" aria-hidden />
          <strong className="font-display font-bold">List your school free</strong>
          <span className="hidden text-white/85 sm:inline">— verified within 2 working days</span>
        </p>
        <span className="hidden h-6 w-px bg-white/30 sm:block" aria-hidden />
        <Link
          href="/register?type=SCHOOL_ADMIN"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-[9px] px-1 font-medium text-white hover:underline"
        >
          Get started <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
