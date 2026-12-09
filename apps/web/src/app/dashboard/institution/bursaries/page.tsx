import type { Metadata } from 'next';
import { PortalBursaries } from '@/components/portal/bursaries';

export const metadata: Metadata = { title: 'Bursaries' };

export default function Page() {
  return <PortalBursaries kind="institution" />;
}
