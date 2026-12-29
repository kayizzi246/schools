import Link from 'next/link';
import { contactHref, contactWords } from '@/lib/contact';
import { siteContent } from '@/lib/site-content';

export { BRAND } from '@/lib/brand';

export interface LegalSection {
  title: string;
  body: React.ReactNode;
}

/** Shared layout for Terms, Privacy and Refunds: numbered sections, table of contents, last-updated date. */
export async function LegalPage({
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
  const content = await siteContent();
  const href = contactHref(content);
  return (
    <div className="container-page max-w-3xl py-5">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated {updated}</p>
      <p role="note" className="mt-3 rounded-[14px] bg-[#fdf0df] p-3 text-sm text-[#8a4b00]">
        Draft for review by a Ugandan lawyer before launch. It describes how the platform actually works
        today.
      </p>
      <div className="mt-5 space-y-3 text-[15px] leading-relaxed">{intro}</div>
      <nav aria-label="On this page" className="mt-5 rounded-[14px] border border-line bg-white p-3">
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
        <section key={s.title} id={`s${i + 1}`} className="mt-6 scroll-mt-28">
          <h2 className="text-xl font-bold">
            {i + 1}. {s.title}
          </h2>
          <div className="mt-2 space-y-3 text-[15px] leading-relaxed [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
            {s.body}
          </div>
        </section>
      ))}
      <p className="mt-7 text-sm text-muted">
        {href && (
          <>
            Questions? Contact{' '}
            <a className="text-navy underline" href={href}>
              {contactWords(content)}
            </a>
            .{' '}
          </>
        )}
        See also{' '}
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
