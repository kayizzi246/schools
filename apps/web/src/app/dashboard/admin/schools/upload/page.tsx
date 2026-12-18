import type { Metadata } from 'next';
import { AdminUploadSchools } from '@/components/admin/schools';

export const metadata: Metadata = { title: 'Upload schools' };

export default function Page() {
  return <AdminUploadSchools />;
}
