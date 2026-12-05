import type { Metadata } from 'next';
import { AdminSearch } from '@/components/admin/admin-pages';

export const metadata: Metadata = { title: 'Search analytics' };

export default function Page() {
  return <AdminSearch />;
}
