import {
  Atom,
  Award,
  Backpack,
  BookOpen,
  Calculator,
  Globe2,
  GraduationCap,
  Lightbulb,
  LibraryBig,
  Microscope,
  Music,
  Palette,
  PencilLine,
  Ruler,
  School,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/** [icon, left %, top %, size px, float duration s, delay s, phones too] */
const ICONS: [LucideIcon, number, number, number, number, number, boolean][] = [
  [GraduationCap, 4, 14, 64, 9, 0, true],
  [BookOpen, 15, 58, 44, 11, -3, false],
  [PencilLine, 9, 84, 36, 8, -5, true],
  [Atom, 24, 22, 34, 12, -2, false],
  [Calculator, 2, 44, 40, 10, -7, false],
  [Globe2, 30, 80, 38, 13, -4, false],
  [Lightbulb, 19, 6, 30, 9, -6, false],
  [Backpack, 88, 10, 56, 10, -1, true],
  [Microscope, 78, 52, 46, 12, -6, false],
  [Award, 93, 64, 40, 9, -3, true],
  [LibraryBig, 70, 18, 34, 11, -8, false],
  [Ruler, 84, 88, 38, 10, -2, false],
  [Music, 64, 84, 30, 8, -4, false],
  [School, 96, 34, 34, 13, -9, false],
  [Palette, 44, 90, 30, 12, -6, false],
  [Trophy, 54, 6, 28, 10, -2, false],
];

/**
 * Faint education icons drifting slowly behind the home hero (owner, 2026-12-14: "animated icons, transparent, in
 * the background"). Decoration only: hidden from screen readers, no pointer events, still when the visitor asks for
 * reduced motion. Most sit at the sides, away from the title; phones show only a few.
 */
export function HeroIcons() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {ICONS.map(([Icon, left, top, size, dur, delay, phone], i) => (
        <span
          key={i}
          className={cn('hero-float absolute text-white', !phone && 'max-md:hidden')}
          style={
            {
              left: `${left}%`,
              top: `${top}%`,
              '--dur': `${dur}s`,
              animationDelay: `${delay}s`,
              opacity: size > 45 ? 0.09 : 0.07,
            } as React.CSSProperties
          }
        >
          <Icon style={{ width: size, height: size }} strokeWidth={1.5} />
        </span>
      ))}
    </div>
  );
}
