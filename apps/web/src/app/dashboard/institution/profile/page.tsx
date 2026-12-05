import type { Metadata } from 'next';
import { PortalProfile } from '@/components/portal/pages';

export const metadata: Metadata = { title: 'Profile' };

export default function Page() {
  return <PortalProfile kind={'institution'} />;
}
