import Link from 'next/link';
import { AuthPoster } from '@/components/auth/auth-poster';
import { Logo } from '@/components/layout/logo';

/**
 * Login, sign-up and code pages (owner's reference): white form side on the left with the logo at the top and the
 * legal links at the bottom; a light poster with very large type on the right (desktop only).
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-h-dvh flex-col px-5 pt-7 pb-6 sm:px-10 lg:pt-10 xl:px-16">
        <Logo dark className="self-start text-[22px] md:text-[24px]" />
        <main className="flex flex-1 justify-center py-10 lg:items-center">
          <div className="w-full max-w-[440px]">{children}</div>
        </main>
        <nav aria-label="Legal" className="flex items-center justify-center gap-4 text-[14px] text-ink">
          <Link href="/terms" className="hover:text-navy hover:underline">
            Terms and conditions
          </Link>
          <span aria-hidden className="size-1 rounded-full bg-ink" />
          <Link href="/privacy" className="hover:text-navy hover:underline">
            Privacy policy
          </Link>
        </nav>
      </div>
      <AuthPoster className="sticky top-0 hidden h-dvh lg:flex" />
    </div>
  );
}
