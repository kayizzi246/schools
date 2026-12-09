'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileText,
  GraduationCap,
  HandCoins,
  Heart,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Moon,
  Music,
  Receipt,
  ScrollText,
  Search,
  Settings,
  Star,
  Sun,
  Trophy,
  Upload,
  UserRound,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { Logo } from '@/components/layout/logo';
import { SUPPORT_EMAIL } from '@/components/legal/legal-page';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';

type Item = { href: string; label: string; icon: typeof Bell; exact?: boolean; roles?: string[] };

const LEARNER: Item[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/enquiries', label: 'My messages', icon: MessageSquare },
  { href: '/dashboard/shortlist', label: 'Saved', icon: Heart },
  { href: '/dashboard/library', label: 'My Library', icon: BookOpen },
  { href: '/dashboard/orders', label: 'Purchases', icon: Receipt },
  { href: '/dashboard/settings', label: 'Account', icon: Settings },
];
const listing = (base: '/dashboard/school' | '/dashboard/institution'): Item[] => [
  { href: base, label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: `${base}/enquiries`, label: 'Messages', icon: Inbox },
  { href: `${base}/profile`, label: 'Profile', icon: Building2 },
  { href: `${base}/photos`, label: 'Photos & documents', icon: ImageIcon },
  ...(base === '/dashboard/school'
    ? [
        { href: `${base}/personnel`, label: 'Personnel', icon: UserRound },
        { href: `${base}/results`, label: 'UNEB performance', icon: Trophy },
        { href: `${base}/activities`, label: 'Co-curricular', icon: Music },
        { href: `${base}/fees`, label: 'Fees & classes', icon: Wallet },
        { href: `${base}/admissions`, label: 'Admissions', icon: ClipboardCheck },
      ]
    : [
        { href: `${base}/programmes`, label: 'Programmes', icon: GraduationCap },
        { href: `${base}/campuses`, label: 'Campuses', icon: Map },
      ]),
  { href: `${base}/bursaries`, label: 'Bursaries', icon: HandCoins },
  { href: `${base}/staff`, label: 'Staff', icon: Users },
  { href: `${base}/plans`, label: 'Plans & payments', icon: CreditCard },
  { href: `${base}/analytics`, label: 'Analytics', icon: BarChart3 },
];
const PROVIDER: Item[] = [
  { href: '/dashboard/provider', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/provider/materials', label: 'My materials', icon: FileText },
  { href: '/dashboard/provider/materials/new', label: 'Upload', icon: Upload, exact: true },
  { href: '/dashboard/provider/earnings', label: 'Earnings & payouts', icon: Wallet },
  { href: '/dashboard/provider/profile', label: 'Provider profile', icon: Settings },
];
const SUPER = ['SUPER_ADMIN'];
const ADMIN: Item[] = [
  { href: '/dashboard/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/admin/queue', label: 'Verification queue', icon: ListChecks },
  { href: '/dashboard/admin/users', label: 'Users', icon: Users, roles: SUPER },
  { href: '/dashboard/admin/lists', label: 'Categories & lists', icon: ScrollText, roles: SUPER },
  { href: '/dashboard/admin/featured', label: 'Featured', icon: Star, roles: SUPER },
  { href: '/dashboard/admin/plans', label: 'Plans & commission', icon: CreditCard, roles: SUPER },
  { href: '/dashboard/admin/payouts', label: 'Payouts', icon: Wallet, roles: SUPER },
  { href: '/dashboard/admin/reports', label: 'Reports', icon: FileText, roles: SUPER },
  { href: '/dashboard/admin/search', label: 'Search analytics', icon: Search, roles: SUPER },
  { href: '/dashboard/admin/audit', label: 'Audit log', icon: ScrollText, roles: SUPER },
];

function navFor(pathname: string, role: string): { title: string; items: Item[] } {
  if (pathname.startsWith('/dashboard/admin'))
    return {
      title: role === 'SUPER_ADMIN' ? 'Admin' : 'Moderation',
      items: ADMIN.filter((i) => !i.roles || i.roles.includes(role)),
    };
  if (pathname.startsWith('/dashboard/school'))
    return { title: 'School portal', items: listing('/dashboard/school') };
  if (pathname.startsWith('/dashboard/institution'))
    return { title: 'Institution portal', items: listing('/dashboard/institution') };
  if (pathname.startsWith('/dashboard/provider')) return { title: 'Provider', items: PROVIDER };
  return { title: 'My account', items: LEARNER };
}

/** Extra sections a role can switch to (e.g. a school admin who also sells materials). */
function switches(role: string): { href: string; label: string }[] {
  const out: { href: string; label: string }[] = [];
  if (role === 'SCHOOL_ADMIN' || role === 'SCHOOL_STAFF')
    out.push({ href: '/dashboard/school', label: 'School portal' });
  if (role === 'INSTITUTION_ADMIN' || role === 'INSTITUTION_STAFF')
    out.push({ href: '/dashboard/institution', label: 'Institution portal' });
  if (['PROVIDER', 'SCHOOL_ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN'].includes(role))
    out.push({ href: '/dashboard/provider', label: 'Sell materials' });
  if (role === 'MODERATOR' || role === 'SUPER_ADMIN') out.push({ href: '/dashboard/admin', label: 'Admin' });
  return out;
}

type Notes = {
  items: {
    id: string;
    title: string;
    body: string;
    link: string | null;
    readAt: string | null;
    createdAt: string;
  }[];
  unread: number;
};

const navLink =
  'relative flex min-h-11 items-center gap-3 px-4 text-[14px] font-medium transition-colors focus-visible:outline-offset-[-3px]';

/**
 * Sidebar links. The active one is a white tab that joins the white content panel, with curved inner corners
 * drawn by the ::before / ::after shadows.
 */
function NavList({
  items,
  pathname,
  onNavigate,
  joined,
}: {
  items: Item[];
  pathname: string;
  onNavigate?: () => void;
  joined: boolean;
}) {
  // The most specific matching item is active (so "Upload" wins over "My materials").
  const active = items
    .filter((i) => (i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <ul className="space-y-1">
      {items.map((i) => {
        const on = active === i.href;
        return (
          <li key={i.href}>
            <Link
              href={i.href}
              onClick={onNavigate}
              aria-current={on ? 'page' : undefined}
              className={cn(
                navLink,
                on
                  ? joined
                    ? "rounded-l-[16px] bg-white font-semibold text-navy before:pointer-events-none before:absolute before:-top-4 before:right-0 before:size-4 before:rounded-br-[16px] before:shadow-[4px_4px_0_4px_var(--dash-panel,#fff)] before:content-[''] after:pointer-events-none after:absolute after:right-0 after:-bottom-4 after:size-4 after:rounded-tr-[16px] after:shadow-[4px_-4px_0_4px_var(--dash-panel,#fff)] after:content-['']"
                    : 'mr-3 rounded-[12px] bg-white font-semibold text-navy'
                  : 'mr-3 rounded-[12px] text-[#c3e3cf] hover:bg-white/10 hover:text-white',
              )}
            >
              <i.icon className={cn('size-[18px] shrink-0', on ? 'text-[#2a7a4f]' : '')} aria-hidden />
              {i.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function NotificationsBell({ notes }: { notes: Notes | undefined }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="relative inline-flex size-11 items-center justify-center rounded-[12px] hover:bg-page"
      >
        <Bell className="size-5" aria-hidden />
        <span className="sr-only">Notifications</span>
        {notes?.unread ? (
          <span className="absolute top-1 right-0.5 h-[18px] min-w-[18px] rounded-full bg-orange px-1 text-center text-[11px] leading-[18px] font-bold text-on-orange ring-2 ring-white">
            {notes.unread}
            <span className="sr-only"> unread</span>
          </span>
        ) : null}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-1 w-[min(22rem,calc(100vw-2rem))] rounded-[14px] border border-line bg-white">
          <div className="flex items-center justify-between border-b border-line px-4 py-2">
            <p className="font-semibold">Notifications</p>
            <Link href="/dashboard/notifications" className="text-sm font-semibold text-navy underline">
              See all
            </Link>
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {(notes?.items ?? []).slice(0, 8).map((n) => (
              <li
                key={n.id}
                className={cn('border-b border-line px-4 py-3 last:border-0', !n.readAt && 'bg-warn-bg/40')}
              >
                <Link href={n.link ?? '/dashboard/notifications'} className="block">
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="line-clamp-2 text-sm text-muted">{n.body}</p>
                </Link>
              </li>
            ))}
            {notes && notes.items.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-muted">Nothing yet</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

/** "Good morning" etc. by the time in Kampala. */
function greeting() {
  const h = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: 'Africa/Kampala',
    }).format(new Date()),
  );
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

/** Light or dark dashboard. Starts from the device setting; the choice is remembered on this device. */
function useDashTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem('dash-theme');
    setDark(saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
  }, []);
  const toggle = () =>
    setDark((d) => {
      localStorage.setItem('dash-theme', d ? 'light' : 'dark');
      return !d;
    });
  return { dark, toggle };
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { dark, toggle } = useDashTheme();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [hello, setHello] = useState('Welcome');
  const role = user?.role ?? 'LEARNER';
  const nav = navFor(pathname, role);
  const other = switches(role).filter((s) => !pathname.startsWith(s.href));
  const { data: notes, reload } = useApi<Notes>(user ? '/notifications' : null);

  useEffect(() => {
    setOpen(false);
    void reload();
  }, [pathname, reload]);
  useEffect(() => setHello(greeting()), []);

  const side = (joined: boolean) => (
    <>
      {user && (
        <div className="mb-7 flex items-center gap-3 pr-3 pl-1">
          <span
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-white/80 bg-[#1f6b43] font-display text-base font-bold text-white"
            aria-hidden
          >
            {initials(user.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-[16px] font-bold text-white">{user.name}</p>
            <p className="truncate text-xs text-[#9fcdb1]">{user.phone}</p>
          </div>
        </div>
      )}
      <p className="px-4 pb-2 text-xs font-semibold tracking-wider text-[#9fcdb1] uppercase">{nav.title}</p>
      <NavList items={nav.items} pathname={pathname} onNavigate={() => setOpen(false)} joined={joined} />
      {other.length > 0 && (
        <>
          <p className="mt-7 px-4 pb-2 text-xs font-semibold tracking-wider text-[#9fcdb1] uppercase">
            Switch to
          </p>
          <ul className="space-y-1">
            {[
              ...other,
              ...(role !== 'LEARNER' ? [{ href: '/dashboard/enquiries', label: 'My account' }] : []),
            ].map((s) => (
              <li key={s.href}>
                <Link
                  href={s.href}
                  className={cn(
                    navLink,
                    'mr-3 rounded-[12px] text-[#c3e3cf] hover:bg-white/10 hover:text-white',
                  )}
                >
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-8 mr-3 rounded-[18px] bg-[linear-gradient(160deg,#1c4a30_0%,#123222_55%,#0e1f16_100%)] p-4 ring-1 ring-[#3f9d68]/60">
        <p className="font-display text-[15px] font-bold text-white">Need help?</p>
        <p className="mt-1 text-xs leading-relaxed text-white/85">
          Questions about your listing, payments or account? Email our team.
        </p>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="mt-3 inline-flex min-h-10 items-center rounded-[10px] bg-white px-3 text-sm font-semibold text-navy hover:bg-[#e9f6ee]"
        >
          Contact support
        </a>
      </div>
    </>
  );

  const firstName = user?.name.split(' ')[0];

  return (
    <div
      className={cn(
        'min-h-dvh bg-[#100e0f] bg-[radial-gradient(45%_38%_at_0%_0%,rgba(34,163,90,.5)_0%,transparent_70%),radial-gradient(40%_45%_at_0%_100%,rgba(34,163,90,.35)_0%,transparent_70%),radial-gradient(35%_40%_at_100%_100%,rgba(34,163,90,.25)_0%,transparent_70%)] bg-fixed lg:grid lg:grid-cols-[264px_minmax(0,1fr)]',
        dark && 'dash-dark',
      )}
    >
      <aside className="on-green hidden py-6 pl-4 lg:block">
        <div className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto pb-2 [scrollbar-width:none]">
          <Logo className="mb-7 block px-1" />
          <nav aria-label="Dashboard" className="font-display">
            {side(true)}
          </nav>
        </div>
      </aside>

      <div className="min-h-dvh min-w-0 bg-white lg:my-4 lg:mr-4 lg:min-h-[calc(100dvh-2rem)] lg:rounded-[28px]">
        <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b border-line bg-white/95 px-3 py-2 backdrop-blur md:px-6 lg:top-4 lg:min-h-20 lg:rounded-t-[28px]">
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-[12px] hover:bg-page lg:hidden"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu aria-hidden />
          </button>
          <div className="min-w-0">
            <p className="truncate font-display text-[17px] font-semibold text-ink md:text-[22px]">
              {hello}
              {firstName && (
                <>
                  , <span className="font-bold text-navy">{firstName}</span>
                </>
              )}
              <span className="ml-1.5" aria-hidden>
                👋
              </span>
            </p>
            {notes && notes.unread > 0 && (
              <Link
                href="/dashboard/notifications"
                className="hidden text-sm text-muted hover:underline sm:inline"
              >
                You have{' '}
                <span className="font-semibold text-[#2a7a4f]">
                  {notes.unread} new notification{notes.unread === 1 ? '' : 's'}
                </span>
              </Link>
            )}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Link
              href="/"
              className="hidden min-h-11 items-center rounded-[12px] px-3 text-sm font-semibold text-navy hover:bg-page sm:inline-flex"
            >
              View site
            </Link>
            <button
              type="button"
              onClick={toggle}
              aria-pressed={dark}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={dark ? 'Light mode' : 'Dark mode'}
              className="inline-flex size-11 items-center justify-center rounded-[12px] text-navy hover:bg-page"
            >
              {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
            </button>
            {user && <NotificationsBell notes={notes} />}
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex size-11 items-center justify-center rounded-[12px] bg-page text-navy hover:bg-line"
              aria-label="Log out"
            >
              <LogOut className="size-5" aria-hidden />
            </button>
          </div>
        </header>

        {open && (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Dashboard menu"
          >
            <button
              type="button"
              className="absolute inset-0 bg-[#04140b]/50"
              aria-label="Close menu"
              onClick={() => setOpen(false)}
            />
            <div className="on-green absolute inset-y-0 left-0 w-[min(18rem,85vw)] overflow-y-auto bg-[#100e0f] bg-[radial-gradient(80%_40%_at_0%_0%,rgba(34,163,90,.4)_0%,transparent_70%)] py-4 pl-3">
              <div className="mb-5 flex items-center justify-between pr-3 pl-1">
                <Logo />
                <button
                  type="button"
                  className="inline-flex size-11 items-center justify-center text-white"
                  aria-label="Close menu"
                  onClick={() => setOpen(false)}
                >
                  <X aria-hidden />
                </button>
              </div>
              <nav aria-label="Dashboard" className="font-display">
                {side(false)}
              </nav>
            </div>
          </div>
        )}

        <main id="main" className="max-w-[1680px] px-3 py-5 md:px-6 md:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
