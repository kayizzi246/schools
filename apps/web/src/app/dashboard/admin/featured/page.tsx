import type { Metadata } from 'next';
import { AdminFeatured } from '@/components/admin/admin-pages';

export const metadata: Metadata = { title: 'Featured' };

export default function Page() {
  return <AdminFeatured />;
}
