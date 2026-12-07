import type { PopularMaterial, PopularProgramme, PopularSchool } from './popular';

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
