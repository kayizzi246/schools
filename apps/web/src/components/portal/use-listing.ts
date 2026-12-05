'use client';

import { useApi } from '@/lib/use-api';
import type { InstitutionData, Kind, ListingData, SchoolData } from './types';

type Result<T> = ReturnType<typeof useApi<T>>;

/** The caller's own school/institution, as the editor sees it (includes items waiting for review). */
export function useListing(kind: 'school'): Result<SchoolData>;
export function useListing(kind: 'institution'): Result<InstitutionData>;
export function useListing(kind: Kind): Result<ListingData>;
export function useListing(kind: Kind): Result<SchoolData> | Result<InstitutionData> | Result<ListingData> {
  // The API returns the shape matching `kind`; the overloads above narrow it for callers.
  return useApi<ListingData>(`/manage/${kind}`);
}
