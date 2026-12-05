import type { Metadata } from 'next';
import { ProviderOverviewPage } from '@/components/provider/provider-pages';

export const metadata: Metadata = { title: 'Sell materials' };

export default function Page() {
  return <ProviderOverviewPage />;
}
