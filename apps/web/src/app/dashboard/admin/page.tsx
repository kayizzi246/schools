import type { Metadata } from 'next';
import { AdminOverview } from '@/components/admin/admin-pages';

export const metadata: Metadata = { title: 'Admin' };

export default function Page() {
  return <AdminOverview />;
}
