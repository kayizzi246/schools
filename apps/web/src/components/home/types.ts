export type PopularSchool = {
  slug: string;
  name: string;
  rating: number;
  reviewCount: number;
  feesFrom: number | null;
  levels: string[];
  district: string;
  imageUrl: string | null;
};
export type PopularProgramme = {
  slug: string;
  name: string;
  awardLevel: string;
  tuitionPerSemesterUGX: number;
  durationMonths: number;
  duration?: string | null;
  institutionName: string;
};
export type PopularMaterial = {
  slug: string;
  title: string;
  priceUGX: number;
  type: string;
  avgRating: number;
  subject?: string;
  coverUrl: string | null;
};

export type Testimonial = {
  id: string;
  rating: number;
  comment: string;
  date: string;
  author: string;
  about: { name: string; href: string };
};

/** GET /home */
export interface HomeData {
  counts: { schools: number; institutions: number; programmes: number; materials: number };
  testimonials?: Testimonial[];
  popularSchools: PopularSchool[];
  popularProgrammes: PopularProgramme[];
  popularMaterials: PopularMaterial[];
}
