import Link from 'next/link';

export const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? 'Education Listing';
export const SUPPORT_EMAIL = 'support@example.ug';

export interface LegalSection {
  title: string;
  body: React.ReactNode;
}

/** Shared layout for Terms, Privacy and Refunds: numbered sections, table of contents, last-updated date. */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated {updated}</p>
      <p role="note" className="mt-4 rounded-[14px] bg-[#fdf0df] p-4 text-sm text-[#8a4b00]">
        Draft for review by a Ugandan lawyer before launch. It describes how the platform actually works
        today.
      </p>
      <div className="mt-6 space-y-3 text-[14px] leading-relaxed">{intro}</div>
      <nav aria-label="On this page" className="mt-6 rounded-[14px] border border-line bg-white p-4">
        <ol className="list-decimal pl-5 text-sm">
          {sections.map((s, i) => (
            <li key={s.title}>
              <a
                href={`#s${i + 1}`}
                className="inline-flex min-h-10 items-center text-navy underline-offset-2 hover:underline"
              >
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {sections.map((s, i) => (
        <section key={s.title} id={`s${i + 1}`} className="mt-8 scroll-mt-28">
          <h2 className="text-xl font-bold">
            {i + 1}. {s.title}
          </h2>
          <div className="mt-2 space-y-3 text-[14px] leading-relaxed [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
            {s.body}
          </div>
        </section>
      ))}
      <p className="mt-10 text-sm text-muted">
        Questions? Email{' '}
        <a className="text-navy underline" href={`mailto:${SUPPORT_EMAIL}`}>
          {SUPPORT_EMAIL}
        </a>
        . See also{' '}
        <Link className="text-navy underline" href="/terms">
          Terms
        </Link>
        ,{' '}
        <Link className="text-navy underline" href="/privacy">
          Privacy
        </Link>{' '}
        and{' '}
        <Link className="text-navy underline" href="/refunds">
          Refunds
        </Link>
        .
      </p>
    </div>
  );
}
