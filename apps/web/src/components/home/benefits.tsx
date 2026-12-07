'use client';

import * as Accordion from '@radix-ui/react-accordion';
import { ChevronDown } from 'lucide-react';

const ITEMS = [
  {
    q: 'Every listing is checked',
    a: 'Our team checks each school, university, college and study material before it appears. When a school changes its fees or documents, the change is checked again before it goes live.',
  },
  {
    q: 'Real fees, in one place',
    a: 'See fees per term, boarding costs and tuition per semester side by side. Filter by what you can afford, then compare up to 3 options.',
  },
  {
    q: 'Talk to schools directly',
    a: 'Send an enquiry from any listing and get the reply in your inbox, with an SMS or email to let you know.',
  },
  {
    q: 'Study materials with Mobile Money',
    a: 'Download past papers, notes and revision guides. Many are free; paid ones are bought with Mobile Money or card and stay in My Library.',
  },
  {
    q: 'Featured is always labelled',
    a: 'Schools can pay to be Featured, but they are always marked "Featured", limited to 3 per page, and only shown when they match your filters.',
  },
];

/** "Why parents use us" accordion (one item open at a time, keyboard accessible via Radix). */
export function BenefitsAccordion() {
  return (
    <Accordion.Root type="single" collapsible defaultValue="0" className="mt-8 grid gap-3">
      {ITEMS.map((it, i) => (
        <Accordion.Item
          key={it.q}
          value={String(i)}
          className="overflow-hidden rounded-[16px] bg-white shadow-[0_14px_40px_-30px_rgba(9,30,108,.5)]"
        >
          <Accordion.Header>
            <Accordion.Trigger className="group flex min-h-14 w-full items-center justify-between gap-4 px-5 text-left font-display text-[15px] font-bold text-ink">
              {it.q}
              <ChevronDown
                className="size-5 shrink-0 text-navy transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                aria-hidden
              />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="px-5 pb-5 text-sm text-muted">{it.a}</Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
