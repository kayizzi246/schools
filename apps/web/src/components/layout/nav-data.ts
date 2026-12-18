import {
  Baby,
  BedDouble,
  BookOpen,
  BookOpenCheck,
  Building2,
  CalendarDays,
  FileText,
  Gift,
  Globe2,
  GraduationCap,
  Laptop,
  MapPin,
  Moon,
  NotebookPen,
  PlayCircle,
  School,
  ScrollText,
  type LucideIcon,
} from 'lucide-react';
import { searchHref } from '@/lib/search-url';

const q = (p: Record<string, string>) => searchHref(p);

export type MenuItem = { label: string; desc: string; href: string; Icon: LucideIcon };
export type Promo = { eyebrow: string; title: string; href: string; cta: string };
export type MenuEntry = {
  label: string;
  items: MenuItem[];
  all: { label: string; href: string };
  promo: Promo;
};
export type LinkEntry = { label: string; href: string; tag?: string };
export type NavEntry = MenuEntry | LinkEntry;

export const isMenu = (e: NavEntry): e is MenuEntry => 'items' in e;

export const NAV: NavEntry[] = [
  {
    label: 'Schools',
    items: [
      {
        label: 'Nursery & kindergarten',
        desc: 'Baby, middle and top class',
        href: q({ category: 'schools', level: 'KINDERGARTEN' }),
        Icon: Baby,
      },
      {
        label: 'Primary schools',
        desc: 'P1 to P7, day and boarding',
        href: q({ category: 'schools', level: 'PRIMARY' }),
        Icon: School,
      },
      {
        label: 'O-Level',
        desc: 'S1 to S4 secondary schools',
        href: q({ category: 'schools', level: 'O_LEVEL' }),
        Icon: BookOpen,
      },
      {
        label: 'A-Level',
        desc: 'S5 and S6, by subject combination',
        href: q({ category: 'schools', level: 'A_LEVEL' }),
        Icon: GraduationCap,
      },
      {
        label: 'Boarding schools',
        desc: 'Full boarding across Uganda',
        href: q({ category: 'schools', boarding: 'BOARDING' }),
        Icon: BedDouble,
      },
      {
        label: 'International curriculum',
        desc: 'Cambridge and IB schools',
        href: q({ category: 'schools', curriculum: 'CAMBRIDGE,IB' }),
        Icon: Globe2,
      },
      { label: 'Schools in Kampala', desc: 'All levels in the city', href: '/schools/kampala', Icon: MapPin },
      {
        label: 'Schools in Wakiso',
        desc: 'Entebbe, Kira, Nansana and more',
        href: '/schools/wakiso',
        Icon: MapPin,
      },
    ],
    all: { label: 'Browse all schools', href: q({ category: 'schools' }) },
    promo: {
      eyebrow: 'Run a school?',
      title: 'List it for free and get messages from parents.',
      href: '/register?type=SCHOOL_ADMIN',
      cta: 'List your school',
    },
  },
  {
    label: 'Universities & Colleges',
    items: [
      {
        label: 'Degrees',
        desc: "Bachelor's and postgraduate",
        href: q({ category: 'institutions', award: 'DEGREE' }),
        Icon: GraduationCap,
      },
      {
        label: 'Diplomas',
        desc: 'National and ordinary diplomas',
        href: q({ category: 'institutions', award: 'DIPLOMA' }),
        Icon: ScrollText,
      },
      {
        label: 'Certificates',
        desc: 'Short and vocational courses',
        href: q({ category: 'institutions', award: 'CERTIFICATE' }),
        Icon: FileText,
      },
      {
        label: 'Evening & weekend',
        desc: 'Study while you work',
        href: q({ category: 'institutions', mode: 'EVENING,WEEKEND' }),
        Icon: Moon,
      },
      {
        label: 'Online courses',
        desc: 'Learn from anywhere',
        href: q({ category: 'institutions', mode: 'ONLINE' }),
        Icon: Laptop,
      },
      {
        label: 'January intake',
        desc: 'Programmes starting in January',
        href: q({ category: 'institutions', intake: 'JAN' }),
        Icon: CalendarDays,
      },
    ],
    all: { label: 'Browse all programmes', href: q({ category: 'institutions' }) },
    promo: {
      eyebrow: 'Choosing a course?',
      title: 'Compare up to 3 programmes side by side: fees, duration and entry.',
      href: '#compare',
      cta: 'Open compare',
    },
  },
  {
    label: 'E-Learning',
    items: [
      {
        label: 'Past papers',
        desc: 'PLE, UCE and UACE',
        href: q({ category: 'materials', type: 'PAST_PAPER' }),
        Icon: FileText,
      },
      {
        label: 'Notes',
        desc: 'Topic notes by teachers',
        href: q({ category: 'materials', type: 'NOTES' }),
        Icon: NotebookPen,
      },
      {
        label: 'Revision guides',
        desc: 'Exam-ready summaries',
        href: q({ category: 'materials', type: 'REVISION_GUIDE' }),
        Icon: BookOpenCheck,
      },
      {
        label: 'Video lessons',
        desc: 'Watch and learn',
        href: q({ category: 'materials', type: 'VIDEO' }),
        Icon: PlayCircle,
      },
      {
        label: 'Free materials',
        desc: 'Download at no cost',
        href: q({ category: 'materials', price: 'FREE' }),
        Icon: Gift,
      },
    ],
    all: { label: 'Browse the library', href: q({ category: 'materials' }) },
    promo: {
      eyebrow: 'Free to start',
      title: 'Past papers and notes, checked by our team.',
      href: q({ category: 'materials', price: 'FREE' }),
      cta: 'See free materials',
    },
  },
  { label: 'Compare', href: '#compare' },
  { label: 'For schools', href: '/for-schools', tag: 'FREE' },
];

/** Shortcuts shown in the search palette before anything is typed. */
export const QUICK_LINKS: { label: string; href: string; Icon: LucideIcon }[] = [
  { label: 'Primary schools', href: q({ category: 'schools', level: 'PRIMARY' }), Icon: School },
  { label: 'Boarding schools', href: q({ category: 'schools', boarding: 'BOARDING' }), Icon: BedDouble },
  { label: 'Degrees', href: q({ category: 'institutions', award: 'DEGREE' }), Icon: GraduationCap },
  { label: 'Universities & colleges', href: q({ category: 'institutions' }), Icon: Building2 },
  { label: 'Past papers', href: q({ category: 'materials', type: 'PAST_PAPER' }), Icon: FileText },
  { label: 'Free materials', href: q({ category: 'materials', price: 'FREE' }), Icon: Gift },
];
