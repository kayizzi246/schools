import type { Metadata } from 'next';
import { SchoolAdmissions } from '@/components/portal/admissions';

export const metadata: Metadata = { title: 'Admissions' };

export default function Page() {
  return <SchoolAdmissions />;
}
