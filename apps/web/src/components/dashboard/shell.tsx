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
  Heart,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Receipt,
  ScrollText,
  Search,
  Settings,
  Star,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { Logo } from '@/components/layout/logo';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';

type Item = { href: string; label: string; icon: typeof Bell; exact?: boolean; roles?: string[] };

const LEARNER: Item[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/enquiries', label: 'My enquiries', icon: MessageSquare },
  { href: '/dashboard/shortlist', label: 'Shortlist', icon: Heart },
  { href: '/dashboard/library', label: 'My Library', icon: BookOpen },
  { href: '/dashboard/orders', label: 'Purchases', icon: Receipt },
  { href: '/dashboard/settings', label: 'Account', icon: Settings },
];
const listing = (base: '/dashboard/school' | '/dashboard/institution'): Item[] => [
  { href: base, label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: `${base}/enquiries`, label: 'Enquiries', icon: Inbox },
  { href: `${base}/profile`, label: 'Profile', icon: Building2 },
  { href: `${base}/photos`, label: 'Photos & documents', icon: ImageIcon },
  ...(base === '/dashboard/school'
    ? [
        { href: `${base}/fees`, label: 'Fees & classes', icon: Wallet },
        { href: `${base}/admissions`, label: 'Admissions', icon: ClipboardCheck },
      ]
    : [
        { href: `${base}/programmes`, label: 'Programmes', icon: GraduationCap },
        { href: `${base}/campuses`, label: 'Campuses', icon: Map },
      ]),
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

function NavList({
  items,
  pathname,
  onNavigate,
}: {
  items: Item[];
  pathname: string;
  onNavigate?: () => void;
}) {
  // The most specific matching item is active (so "Upload" wins over "My materials").
  const active = items
    .filter((i) => (i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <ul className="space-y-0.5">
      {items.map((i) => (
        <li key={i.href}>
          <Link
            href={i.href}
            onClick={onNavigate}
            aria-current={active === i.href ? 'page' : undefined}
            className={cn(
              'flex min-h-11 items-center gap-3 rounded-[9px] px-3 text-[14px] font-medium text-[#dbe4ee] hover:bg-white/10 hover:text-white',
              active === i.href && 'bg-navy-deep text-white',
            )}
          >
            <i.icon className="size-4 shrink-0" aria-hidden />
            {i.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function NotificationsBell() {
  const { data, reload } = useApi<{
    items: {
      id: string;
      title: string;
      body: string;
      link: string | null;
      readAt: string | null;
      createdAt: string;
    }[];
    unread: number;
  }>('/notifications');
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    setOpen(false);
    void reload();
  }, [pathname, reload]);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="relative inline-flex size-11 items-center justify-center rounded-[9px] hover:bg-page"
      >
        <Bell className="size-5" aria-hidden />
        <span className="sr-only">Notifications</span>
        {data?.unread ? (
          <span className="absolute top-1.5 right-1.5 min-w-4 rounded-full bg-orange px-1 text-[10px] font-bold text-navy">
            {data.unread}
            <span className="sr-only"> unread</span>
          </span>
        ) : null}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-1 w-[min(22rem,calc(100vw-2rem))] rounded-[14px] border border-line bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-2">
            <p className="font-semibold">Notifications</p>
            <Link href="/dashboard/notifications" className="text-sm font-semibold text-navy underline">
              See all
            </Link>
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {(data?.items ?? []).slice(0, 8).map((n) => (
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
            {data && data.items.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-muted">Nothing yet</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const role = user?.role ?? 'LEARNER';
  const nav = navFor(pathname, role);
  const other = switches(role).filter((s) => !pathname.startsWith(s.href));

  useEffect(() => setOpen(false), [pathname]);

  const side = (
    <>
      <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-white/60 uppercase">{nav.title}</p>
      <NavList items={nav.items} pathname={pathname} onNavigate={() => setOpen(false)} />
      {other.length > 0 && (
        <>
          <p className="mt-6 px-3 pb-2 text-xs font-semibold tracking-wider text-white/60 uppercase">
            Switch to
          </p>
          <ul className="space-y-0.5">
            {other.map((s) => (
              <li key={s.href}>
                <Link
                  href={s.href}
                  className="flex min-h-11 items-center rounded-[9px] px-3 text-[14px] text-[#dbe4ee] hover:bg-white/10 hover:text-white"
                >
                  {s.label}
                </Link>
              </li>
            ))}
            {role !== 'LEARNER' && (
              <li>
                <Link
                  href="/dashboard/enquiries"
                  className="flex min-h-11 items-center rounded-[9px] px-3 text-[14px] text-[#dbe4ee] hover:bg-white/10 hover:text-white"
                >
                  My account
                </Link>
              </li>
            )}
          </ul>
        </>
      )}
    </>
  );

  return (
    <div className="min-h-dvh bg-page lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden bg-navy px-3 py-5 lg:block">
        <div className="sticky top-5">
          <Logo className="mb-6 block px-3" />
          <nav aria-label="Dashboard" className="font-display">
            {side}
          </nav>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-white px-3 md:px-6">
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-[9px] hover:bg-page lg:hidden"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu aria-hidden />
          </button>
          <Logo dark className="lg:hidden" />
          <div className="ml-auto flex items-center gap-1">
            <Link
              href="/"
              className="hidden rounded-[9px] px-3 py-2 text-sm font-semibold text-navy hover:bg-page sm:inline-flex"
            >
              View site
            </Link>
            {user && <NotificationsBell />}
            <span
              className="hidden max-w-40 truncate px-2 text-sm font-semibold md:inline"
              title={user?.name}
            >
              {user?.name}
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex size-11 items-center justify-center rounded-[9px] hover:bg-page"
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
              className="absolute inset-0 bg-black/40"
              aria-label="Close menu"
              onClick={() => setOpen(false)}
            />
            <div className="absolute inset-y-0 left-0 w-[min(18rem,85vw)] overflow-y-auto bg-navy px-3 py-4">
              <div className="mb-4 flex items-center justify-between px-3">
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
                {side}
              </nav>
            </div>
          </div>
        )}

        <main id="main" className="mx-auto max-w-6xl px-3 py-5 md:px-6 md:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
