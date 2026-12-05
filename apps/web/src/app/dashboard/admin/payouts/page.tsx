import type { Metadata } from 'next';
import { AdminPayouts } from '@/components/admin/admin-pages';

export const metadata: Metadata = { title: 'Payouts' };

export default function Page() {
  return <AdminPayouts />;
}
