import type { Metadata } from 'next';
import { SchoolFees } from '@/components/portal/fees';

export const metadata: Metadata = { title: 'Fees' };

export default function Page() {
  return <SchoolFees />;
}
