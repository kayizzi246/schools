import type { Metadata } from 'next';
import { PortalPhotos } from '@/components/portal/photos';

export const metadata: Metadata = { title: 'Photos & documents' };

export default function Page() {
  return <PortalPhotos kind={'institution'} />;
}
