import type { Metadata } from 'next';
import { BRAND, LegalPage } from '@/components/legal/legal-page';
import { contactWords } from '@/lib/contact';
import { siteContent } from '@/lib/site-content';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: `How ${BRAND} collects and protects your personal data.`,
};

export default async function PrivacyPage() {
  const who = contactWords(await siteContent());
  return (
    <LegalPage
      title="Privacy policy"
      updated="16 December 2026"
      intro={
        <p>
          This policy explains what personal data {BRAND} collects, why, and your rights under the Uganda Data
          Protection and Privacy Act, 2019.
        </p>
      }
      sections={[
        {
          title: 'What we collect',
          body: (
            <ul>
              <li>
                <strong>Account:</strong> name, phone number, email (optional), password (stored only as a
                secure hash).
              </li>
              <li>
                <strong>Enquiries and reviews:</strong> your messages, the class or programme you ask about,
                ratings.
              </li>
              <li>
                <strong>Purchases:</strong> what you bought and the payment status. Card and Mobile Money
                details are handled by Pesapal; we never see your PIN or full card number.
              </li>
              <li>
                <strong>Schools, institutions and providers:</strong> listing details, documents for
                verification, payout details.
              </li>
              <li>
                <strong>Usage:</strong> searches (to improve results), pages viewed, device and approximate
                location if you choose “Near me” (used for that search only, not stored with your account).
              </li>
            </ul>
          ),
        },
        {
          title: 'Why we use it',
          body: (
            <ul>
              <li>To run your account, send enquiries to the school you chose and show you their replies.</li>
              <li>To deliver materials you bought, send receipts, and pay providers.</li>
              <li>
                To send SMS and email you need: sign-up codes, replies, receipts, plan reminders. News by SMS
                only when you agreed; every one has a link to stop it.
              </li>
              <li>
                To keep the platform safe (fraud checks, virus scanning of uploads) and to improve search.
              </li>
            </ul>
          ),
        },
        {
          title: 'Who we share it with',
          body: (
            <ul>
              <li>The school or institution you send an enquiry to (your name, phone and message).</li>
              <li>
                Service providers who work for us: Pesapal (payments), EgoSMS (SMS), our hosting and storage
                providers, Google Analytics (anonymised usage statistics).
              </li>
              <li>Authorities, only when the law requires it.</li>
            </ul>
          ),
        },
        {
          title: 'How long we keep it',
          body: (
            <p>
              Account data is kept while your account is open. Payment and earnings records are kept as long
              as tax law requires. Search logs are kept in anonymised form. When you close your account we
              delete or anonymise your personal data, except records we must keep by law.
            </p>
          ),
        },
        {
          title: 'Your rights',
          body: (
            <p>
              You can ask to see, correct or delete your personal data, or object to how it is used. Contact{' '}
              {who} from your account’s email or phone. We reply within 30 days. You may also complain to the
              Personal Data Protection Office (PDPO) of Uganda.
            </p>
          ),
        },
        {
          title: 'Security and cookies',
          body: (
            <p>
              Connections are encrypted (HTTPS). Login uses secure, http-only cookies; we use no advertising
              cookies. Analytics cookies are used only to count visits. Data is stored on servers protected by
              access controls and daily backups.
            </p>
          ),
        },
      ]}
    />
  );
}
