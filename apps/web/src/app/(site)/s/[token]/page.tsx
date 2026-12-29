import type { Metadata } from 'next';
import { StopSms } from './stop-sms';

export const metadata: Metadata = { title: 'Stop our SMS', robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <StopSms token={(await params).token} />;
}
