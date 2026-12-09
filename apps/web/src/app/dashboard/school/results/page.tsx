import type { Metadata } from 'next';
import { SchoolResults } from '@/components/portal/school-sections';

export const metadata: Metadata = { title: 'UNEB performance' };

export default function Page() {
  return <SchoolResults />;
}
