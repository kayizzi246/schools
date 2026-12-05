import type { Metadata } from 'next';
import { ProviderMaterialsPage } from '@/components/provider/provider-pages';

export const metadata: Metadata = { title: 'My materials' };

export default function Page() {
  return <ProviderMaterialsPage />;
}
