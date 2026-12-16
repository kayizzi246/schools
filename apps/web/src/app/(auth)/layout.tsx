import Link from 'next/link';
import { AuthShowcase } from '@/components/auth/auth-showcase';
import { Logo } from '@/components/layout/logo';

/**
 * Login, sign-up and code pages (owner's reference, 2026-12-16: the hosting.com login): a white form side
 * with the logo at the top and a large title; a green side with a photo and a few words (desktop only).
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-side min-h-dvh bg-white lg:grid lg:grid-cols-2">
      <div className="grid min-h-dvh px-5 pt-7 pb-6 sm:px-10 lg:px-14 lg:pt-14 xl:px-20 2xl:px-32">
        {/* One column, so the logo and the form share their left edge on every screen. */}
        <div className="mx-auto flex min-h-full w-full max-w-[560px] flex-col lg:max-w-[700px]">
          <Logo dark className="self-start text-[22px] md:text-[24px]" />
          <main className="flex flex-1 py-10 lg:items-center">
            <div className="w-full">{children}</div>
          </main>
          <nav aria-label="Legal" className="flex items-center justify-center gap-4 text-[14px] text-muted">
            <Link href="/terms" className="inline-flex min-h-11 items-center hover:text-ink hover:underline">
              Terms and conditions
            </Link>
            <span aria-hidden className="size-1 rounded-full bg-muted" />
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center hover:text-ink hover:underline"
            >
              Privacy policy
            </Link>
          </nav>
        </div>
      </div>
      <AuthShowcase className="sticky top-0 hidden h-dvh lg:flex" />
    </div>
  );
}
