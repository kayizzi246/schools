import type { Metadata } from 'next';
import { PlansPage } from '@/components/portal/plans';

export const metadata: Metadata = { title: 'Plans & payments' };

export default function Page() {
  return <PlansPage kind={'institution'} />;
}
