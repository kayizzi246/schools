import { AuthArt } from '@/components/auth/auth-ui';
import { Logo } from '@/components/layout/logo';
import { BRAND } from '@/components/legal/legal-page';

/** Login, sign-up and code pages: form on the left, picture on the right (a short banner on phones). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-h-dvh flex-col px-5 pt-6 pb-6 sm:px-10">
        <div>
          <Logo dark />
        </div>
        <AuthArt compact className="mt-5 h-44 sm:h-56 lg:hidden" />
        <main className="flex flex-1 justify-center py-8 lg:items-center">
          <div className="w-full max-w-[420px]">{children}</div>
        </main>
        <p className="text-center text-xs tracking-wide text-muted uppercase">
          © {new Date().getFullYear()} {BRAND}. All rights reserved
        </p>
      </div>
      <div className="sticky top-0 hidden h-dvh p-5 lg:block">
        <AuthArt className="h-full" />
      </div>
    </div>
  );
}
