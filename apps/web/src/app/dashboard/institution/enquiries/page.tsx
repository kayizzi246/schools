import type { Metadata } from 'next';
import { PortalInbox } from '@/components/portal/inbox';

export const metadata: Metadata = { title: 'Enquiries' };

export default function Page() {
  return <PortalInbox kind={'institution'} />;
}
