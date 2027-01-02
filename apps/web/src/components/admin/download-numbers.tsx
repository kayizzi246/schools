'use client';

import { useState } from 'react';
import { Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { downloadFile } from '@/lib/download';

/** All schools with their phone numbers in one Excel file (owner, 2027-01-02), or only those of the list's filters. */
export function DownloadNumbers({ query, label = 'Schools & numbers' }: { query?: string; label?: string }) {
  const [state, setState] = useState<'busy' | 'failed' | null>(null);
  const go = async () => {
    setState('busy');
    const day = new Date().toISOString().slice(0, 10);
    const p = new URLSearchParams(query);
    p.set('numbers', '1');
    try {
      await downloadFile(`/admin/schools/export?${p}`, `school-numbers-${day}.xlsx`);
      setState(null);
    } catch {
      setState('failed');
    }
  };
  return (
    <Button
      variant="outline"
      onClick={() => void go()}
      disabled={state === 'busy'}
      title="Download all schools with their phone numbers (Excel)"
    >
      <Phone className="size-4" aria-hidden />
      <span aria-live="polite">
        {state === 'busy' ? 'Preparing…' : state === 'failed' ? 'Failed. Try again' : label}
      </span>
    </Button>
  );
}
