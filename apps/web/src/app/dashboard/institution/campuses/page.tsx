import type { Metadata } from 'next';
import { Campuses } from '@/components/portal/campuses';

export const metadata: Metadata = { title: 'Campuses' };

export default function Page() {
  return <Campuses />;
}
