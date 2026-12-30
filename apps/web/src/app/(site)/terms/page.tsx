import type { Metadata } from 'next';
import { BRAND, LegalPage } from '@/components/legal/legal-page';
import { contactWords } from '@/lib/contact';
import { siteContent } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Terms of use', description: `The rules for using ${BRAND}.` };

export default async function TermsPage() {
  const who = contactWords(await siteContent());
  return (
    <LegalPage
      title="Terms of use"
      updated="5 December 2026"
      intro={
        <p>
          {BRAND} helps parents and learners in Uganda find schools, universities, colleges and learning
          materials. By using the site you agree to these terms.
        </p>
      }
      sections={[
        {
          title: 'Accounts',
          body: (
            <ul>
              <li>
                You sign up with your phone number (confirmed by SMS) or email, and a password. Keep your
                password private.
              </li>
              <li>One person, one account. Information you give must be true.</li>
              <li>We may suspend accounts used for spam, fraud, abuse or fake listings or reviews.</li>
            </ul>
          ),
        },
        {
          title: 'Listings by schools and institutions',
          body: (
            <ul>
              <li>Only an authorised representative may list or manage a school or institution.</li>
              <li>
                Every listing is checked by our team before it is shown. Changes to fees, programmes or
                documents are checked again; the approved version stays visible until then.
              </li>
              <li>
                You are responsible for keeping fees, admissions and contacts correct. We may reject or remove
                listings that are misleading.
              </li>
              <li>
                Paid plans give extra features for the period paid. Paid placements are always labelled
                “Featured” and only appear when they match a visitor’s search.
              </li>
            </ul>
          ),
        },
        {
          title: 'Enquiries and reviews',
          body: (
            <ul>
              <li>
                Enquiries go to the school or institution you contact; they see your name, phone and message
                so they can reply.
              </li>
              <li>
                Reviews must be honest and about your own experience. One review per person per school,
                institution or material. Bad words, links and phone numbers are taken out by themselves, and
                we take down reviews with insults, personal details or adverts.
              </li>
            </ul>
          ),
        },
        {
          title: 'Learning materials',
          body: (
            <ul>
              <li>
                Providers confirm they own or have the right to sell what they upload. Each material is
                checked before it is published.
              </li>
              <li>
                When you buy a material you get a personal licence to use it for your own study. Do not share,
                resell or upload it elsewhere. Paid PDFs carry your name and a masked phone number.
              </li>
              <li>
                Prices are in Uganda shillings. Payment is through Pesapal (Mobile Money or card). See the{' '}
                <a className="text-navy underline" href="/refunds">
                  refund policy
                </a>
                .
              </li>
              <li>
                Providers receive the sale price minus our commission and the payment fee, and are paid out on
                request after approval.
              </li>
            </ul>
          ),
        },
        {
          title: 'What we are not responsible for',
          body: (
            <p>
              We check listings carefully but cannot guarantee admission, results, fees charged by a school,
              or the outcome of any course. Agreements about admission and fees are between you and the school
              or institution.
            </p>
          ),
        },
        {
          title: 'Where school information comes from',
          body: (
            <p>
              Schools give it themselves, or it comes from public sources: published exam results, a school’s
              own website (the name of the site is under the photo) and map data ©{' '}
              <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Is something
              about your school wrong, or do you want a photo taken off? Claim your page or write to us, and
              we change it.
            </p>
          ),
        },
        {
          title: 'Changes and contact',
          body: (
            <p>
              We may update these terms; the date at the top shows the latest version. These terms are
              governed by the laws of Uganda. Contact: {who}.
            </p>
          ),
        },
      ]}
    />
  );
}
