import type { Metadata } from 'next';
import { AnalyticsPage } from '@/components/portal/analytics';

export const metadata: Metadata = { title: 'Analytics' };

export default function Page() {
  return <AnalyticsPage kind={'institution'} />;
}
