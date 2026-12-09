import type { Metadata } from 'next';
import { CompareTable } from '@/components/listing/compare-table';

export const metadata: Metadata = { title: 'Compare', robots: { index: false } };

export default function ComparePage() {
  return (
    <div className="container-page max-w-[1100px] py-6">
      <h1 className="text-2xl font-bold md:text-3xl">Compare</h1>
      <p className="mt-1 text-muted">
        Side by side, up to 3 of the same kind. Add items with “+ Compare” on any result.
      </p>
      <div className="mt-6">
        <CompareTable />
      </div>
    </div>
  );
}
