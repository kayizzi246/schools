import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { serverApi } from '@/lib/server-api';
import { ugx } from '@/lib/format';

export const revalidate = 3600;
export const metadata: Metadata = {
  title: 'For schools, colleges and teachers',
  description:
    'List your school or institution for free, receive enquiries from parents and students, and sell learning materials.',
};

interface Plan {
  code: string;
  name: string;
  priceUGX: number;
  features: string[];
}

const FALLBACK: Plan[] = [
  {
    code: 'FREE',
    name: 'Free',
    priceUGX: 0,
    features: ['Verified listing', 'Up to 5 photos', 'Enquiry inbox', 'Basic statistics'],
  },
  {
    code: 'STANDARD',
    name: 'Standard',
    priceUGX: 150_000,
    features: [
      'Everything in Free',
      'Up to 30 photos + video',
      'SMS alert for every enquiry',
      'Full statistics',
    ],
  },
  {
    code: 'FEATURED',
    name: 'Featured',
    priceUGX: 400_000,
    features: [
      'Everything in Standard',
      '“Featured” placement in matching searches',
      'Home page spot in your district',
    ],
  },
];

export default async function ForSchools() {
  const plans = (await serverApi<Plan[]>('/plans', { revalidate: 3600 }).catch(() => null)) ?? FALLBACK;
  return (
    <div>
      <section className="bg-navy py-14 text-white">
        <div className="container-page max-w-3xl space-y-4">
          <h1 className="text-3xl font-bold text-white md:text-4xl">
            Reach parents and students looking for you
          </h1>
          <p className="text-lg text-white/80">
            List your school, university or college for free. Parents compare fees, facilities and reviews —
            then send enquiries straight to your inbox.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/register?type=SCHOOL_ADMIN" className={buttonVariants({ size: 'lg' })}>
              List my school
            </Link>
            <Link
              href="/register?type=INSTITUTION_ADMIN"
              className={buttonVariants({
                size: 'lg',
                variant: 'outline',
                className: 'bg-transparent text-white border-white/40 hover:bg-white/10',
              })}
            >
              List my institution
            </Link>
            <Link
              href="/register?type=PROVIDER"
              className={buttonVariants({
                size: 'lg',
                variant: 'outline',
                className: 'bg-transparent text-white border-white/40 hover:bg-white/10',
              })}
            >
              Sell materials
            </Link>
          </div>
        </div>
      </section>
      <section className="container-page py-12">
        <h2 className="text-2xl font-bold">How it works</h2>
        <ol className="mt-4 grid gap-4 md:grid-cols-3">
          {[
            'Create a free account and add your details, fees and photos.',
            'Our team verifies your listing (usually within 2 working days).',
            'Parents find you, compare and send enquiries. Reply from your dashboard or by phone.',
          ].map((t, i) => (
            <li key={t}>
              <Card className="h-full p-5">
                <p className="font-display text-3xl font-bold text-orange-text">{i + 1}</p>
                <p className="mt-2">{t}</p>
              </Card>
            </li>
          ))}
        </ol>
        <h2 className="mt-12 text-2xl font-bold">Plans</h2>
        <p className="text-muted">
          Prices per term in UGX. Pay with Mobile Money or card. Featured placement only shows when you match
          the parent’s filters, and is always labelled.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {plans.slice(0, 3).map((p) => (
            <Card key={p.code} className={p.code === 'STANDARD' ? 'border-2 border-orange' : ''}>
              <CardBody className="space-y-3 p-6">
                <h3 className="text-xl font-bold">{p.name}</h3>
                <p className="text-3xl font-bold">
                  {p.priceUGX ? ugx(p.priceUGX) : 'Free'}
                  <span className="text-base font-normal text-muted">{p.priceUGX ? ' / term' : ''}</span>
                </p>
                <ul className="space-y-2">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
                      {f}
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          ))}
        </div>
        <h2 className="mt-12 text-2xl font-bold">Teachers and publishers</h2>
        <p className="mt-2 max-w-2xl">
          Upload notes, past papers, revision guides or video lessons. Set your own price or share for free.
          You keep the sale price minus our commission and the payment fee; request a payout to Mobile Money
          any time.
        </p>
      </section>
    </div>
  );
}
