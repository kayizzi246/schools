import { Logo } from '@/components/layout/logo';

/**
 * Bare layout for the payment pages (test checkout, return). They also open inside the payment
 * pop-up, so there is no site header or footer, only a slim logo bar.
 */
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="container-page flex h-14 items-center">
          <Logo dark height="h-11" />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
    </>
  );
}
