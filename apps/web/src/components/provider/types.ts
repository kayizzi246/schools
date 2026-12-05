export interface ProviderProfile {
  id: string;
  type: 'TEACHER' | 'PUBLISHER' | 'SCHOOL' | 'INSTITUTION';
  displayName: string;
  bio: string | null;
  payoutMethod: 'MTN_MOMO' | 'AIRTEL_MONEY' | 'BANK' | null;
  payoutAccountName: string | null;
  payoutNumber: string | null;
  balanceUGX: number;
}

export interface MyMaterial {
  id: string;
  slug: string;
  title: string;
  type: string;
  level: string;
  classLabel: string | null;
  subject: string;
  subjectSlug: string;
  curriculum: 'UNEB' | 'CAMBRIDGE' | 'OTHER';
  year: number | null;
  description: string | null;
  priceUGX: number;
  pages: number | null;
  status: 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'REJECTED' | 'REMOVED';
  rejectionReason: string | null;
  hasFile: boolean;
  fileMime: string | null;
  fileSize: number | null;
  coverUrl: string | null;
  previewUrl: string | null;
  salesCount: number;
  downloadCount: number;
  avgRating: number;
  reviewCount: number;
  hasPendingEdit: boolean;
  updatedAt: string;
}

export interface Payout {
  id: string;
  amountUGX: number;
  method: string;
  number: string;
  status: 'REQUESTED' | 'APPROVED' | 'PAID' | 'REJECTED';
  reference: string | null;
  reason: string | null;
  requestedAt: string;
  paidAt: string | null;
}

export interface ProviderOverview {
  profile: ProviderProfile;
  kpis: {
    balanceUGX: number;
    salesThisMonth: number;
    grossThisMonthUGX: number;
    netThisMonthUGX: number;
    published: number;
    rating: number;
  };
  weeks: { week: string; net: number; sales: number }[];
  materials: MyMaterial[];
  earnings: {
    id: string;
    title: string;
    grossUGX: number;
    commissionUGX: number;
    feeUGX: number;
    netUGX: number;
    createdAt: string;
  }[];
  payouts: Payout[];
  minPayoutUGX: number;
}

export const STATUS_LABEL: Record<MyMaterial['status'], string> = {
  DRAFT: 'Draft',
  IN_REVIEW: 'In review',
  PUBLISHED: 'Live',
  REJECTED: 'Rejected',
  REMOVED: 'Removed',
};
