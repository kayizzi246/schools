import {
  BedDouble,
  Building2,
  Bus,
  Check,
  Church,
  Clock,
  FlaskConical,
  Goal,
  LibraryBig,
  Monitor,
  Music,
  School,
  ShieldCheck,
  Sprout,
  Stethoscope,
  Utensils,
  Waves,
  type LucideIcon,
} from 'lucide-react';

/** An icon for a facility or feature, picked from words in its name; a tick when nothing matches. */
const FEATURE_ICONS: [RegExp, LucideIcon][] = [
  [/computer|\bict\b|wi-?fi|internet/i, Monitor], // before the labs: "Computer lab"
  [/science|\blab/i, FlaskConical], // whole word: "available" has "lab" in it
  [/library|book/i, LibraryBig],
  [/pool|swim/i, Waves],
  [/sport|field|gym|pitch/i, Goal],
  [/sick|clinic|health|nurse/i, Stethoscope],
  [/bus|transport/i, Bus],
  [/chapel|mosque|church|prayer/i, Church],
  [/music|band|choir/i, Music],
  [/dorm|hostel|board|accommodation/i, BedDouble],
  [/kitchen|dining|meal|canteen/i, Utensils],
  [/farm|garden/i, Sprout],
  [/classroom/i, School],
  [/accredit|verified|licen/i, ShieldCheck],
  [/campus/i, Building2],
  [/online|distance|evening|weekend/i, Clock],
];
export const featureIcon = (t: string) => FEATURE_ICONS.find(([re]) => re.test(t))?.[1] ?? Check;
