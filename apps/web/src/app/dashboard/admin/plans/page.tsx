import type { Metadata } from 'next';
import { AdminPlans } from '@/components/admin/admin-pages';

export const metadata: Metadata = { title: 'Plans & commission' };

export default function Page() {
  return <AdminPlans />;
}
