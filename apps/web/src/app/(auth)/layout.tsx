import Link from 'next/link';
import { AuthShowcase } from '@/components/auth/auth-showcase';
import { Logo } from '@/components/layout/logo';
import { BRAND, SUPPORT_EMAIL } from '@/components/legal/legal-page';

/**
 * Login, sign-up and code pages, in the dark style: a showcase panel on the left (desktop only) and the form
 * centred on the right. The `auth-dark` class (globals.css) turns the site's light colours dark for the form.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-dark relative isolate min-h-dvh overflow-hidden bg-[#0b0910] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Soft light behind the form */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-[-10%] right-[-10%] -z-10 size-[520px] rounded-full bg-[#7c3aed]/15 blur-[120px]"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute right-[20%] bottom-[-15%] -z-10 size-[380px] rounded-full bg-orange/10 blur-[120px]"
      />

      <div className="sticky top-0 hidden h-dvh p-4 lg:block xl:p-5">
        <AuthShowcase className="h-full" />
      </div>

      <div className="flex min-h-dvh flex-col px-5 pt-6 pb-6 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <main className="flex flex-1 justify-center py-10 lg:items-center">
          <div className="w-full max-w-[420px]">{children}</div>
        </main>
        <nav
          aria-label="Help and legal"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-muted"
        >
          <a href={`mailto:${SUPPORT_EMAIL}`} className="transition-colors hover:text-ink">
            Support
          </a>
          <Link href="/privacy" className="transition-colors hover:text-ink">
            Privacy
          </Link>
          <Link href="/terms" className="transition-colors hover:text-ink">
            Terms
          </Link>
          <span>
            © {new Date().getFullYear()} {BRAND}
          </span>
        </nav>
      </div>
    </div>
  );
}
