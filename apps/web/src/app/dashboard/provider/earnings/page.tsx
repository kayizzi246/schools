import type { Metadata } from 'next';
import { ProviderEarningsPage } from '@/components/provider/provider-pages';

export const metadata: Metadata = { title: 'Earnings & payouts' };

export default function Page() {
  return <ProviderEarningsPage />;
}
