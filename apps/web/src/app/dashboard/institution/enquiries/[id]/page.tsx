'use client';

import { useParams } from 'next/navigation';
import { EnquiryThread } from '@/components/dashboard/enquiry-thread';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <EnquiryThread id={id} back="/dashboard/institution/enquiries" />;
}
