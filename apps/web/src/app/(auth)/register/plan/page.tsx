import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthLoading } from '@/components/auth/auth-loading';
import { PlanStep } from '@/components/auth/plan-step';

export const metadata: Metadata = { title: 'Choose your plan', robots: { index: false } };

export default function RegisterPlanPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <PlanStep />
    </Suspense>
  );
}
