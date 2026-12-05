import type { Metadata } from 'next';
import { ProviderProfilePage } from '@/components/provider/provider-pages';

export const metadata: Metadata = { title: 'Provider profile' };

export default function Page() {
  return <ProviderProfilePage />;
}
