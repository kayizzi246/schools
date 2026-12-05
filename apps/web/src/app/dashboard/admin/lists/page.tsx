import type { Metadata } from 'next';
import { AdminLists } from '@/components/admin/admin-pages';

export const metadata: Metadata = { title: 'Categories & lists' };

export default function Page() {
  return <AdminLists />;
}
