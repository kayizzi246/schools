import type { Metadata } from 'next';
import { BRAND, LegalPage } from '@/components/legal/legal-page';
import { contactWords } from '@/lib/contact';
import { siteContent } from '@/lib/site-content';

export const metadata: Metadata = {
  title: 'Refund policy',
  description: `Refunds for materials and plans on ${BRAND}.`,
};

export default async function RefundsPage() {
  const who = contactWords(await siteContent());
  return (
    <LegalPage
      title="Refund policy"
      updated="5 December 2026"
      intro={
        <p>All prices are in Uganda shillings and paid through Pesapal (MTN MoMo, Airtel Money or card).</p>
      }
      sections={[
        {
          title: 'Payment taken but nothing received',
          body: (
            <p>
              Most payments are confirmed within a minute. If your material or plan does not appear within 1
              hour, contact {who} with the payment reference from your SMS or receipt. We check with Pesapal
              and either deliver what you paid for or refund the full amount.
            </p>
          ),
        },
        {
          title: 'Learning materials',
          body: (
            <ul>
              <li>
                Because materials can be opened immediately, purchases are not refundable once opened or
                downloaded.
              </li>
              <li>
                We refund in full if the file is broken, empty, or clearly different from its description and
                preview, and the provider cannot fix it within 7 days. Report it within 14 days of purchase.
              </li>
              <li>Charged twice for the same material? The duplicate payment is refunded.</li>
            </ul>
          ),
        },
        {
          title: 'School and institution plans',
          body: (
            <ul>
              <li>
                Plans run for the term paid and are not refunded for unused time, except when we remove a
                listing for reasons that are not the owner’s fault.
              </li>
              <li>
                If your listing is rejected at verification, any plan payment made for it is refunded in full.
              </li>
            </ul>
          ),
        },
        {
          title: 'How refunds are paid',
          body: (
            <p>
              Approved refunds go back to the same Mobile Money number or card within 7 working days. Payment
              fees charged by the network may not be refundable.
            </p>
          ),
        },
      ]}
    />
  );
}
