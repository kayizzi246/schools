'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  ChevronsRight,
  CornerDownLeft,
  ExternalLink,
  LifeBuoy,
  MoreVertical,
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
import { tabGroups } from '@/components/portal/section-tabs';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';

type Item = {
  href: string;
  label: string;
  icon: typeof Bell;
  exact?: boolean;
  roles?: string[];
  /** More pages that light this item up (its tabs). */
  match?: string[];
  /** Small count after the label (new leads). */
  badge?: number;
};

const LEARNER: Item[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/enquiries', label: 'My messages', icon: MessageSquare },
  { href: '/dashboard/shortlist', label: 'Saved', icon: Heart },
  { href: '/dashboard/library', label: 'My Library', icon: BookOpen },
  { href: '/dashboard/orders', label: 'Purchases', icon: Receipt },
  { href: '/dashboard/settings', label: 'Account', icon: Settings },
];
type ListingBase = '/dashboard/school' | '/dashboard/institution';

/**
 * Short, task-first menu for schools and institutions (owner, 2026-12-11). Related pages sit behind one item and
 * show as tabs at the top of the page (`PortalTabs`).
 */
const listing = (base: ListingBase, newLeads?: number): Item[] => {
  const groups = tabGroups(base === '/dashboard/school' ? 'school' : 'institution');
  const group = (i: number, icon: typeof Bell): Item => ({
    href: groups[i]!.tabs[0]!.href,
    label: groups[i]!.label,
    icon,
    match: groups[i]!.tabs.map((t) => t.href),
  });
  return [
    { href: base, label: 'Home', icon: LayoutDashboard, exact: true },
    { href: `${base}/enquiries`, label: 'Leads', icon: Inbox, badge: newLeads || undefined },
    group(0, Building2),
    ...(base === '/dashboard/school' ? [group(1, Trophy)] : []),
    { href: `${base}/staff`, label: 'Team', icon: Users },
    group(base === '/dashboard/school' ? 2 : 1, CreditCard),
  ];
};

/** Every page of a school / institution portal, for the dashboard search box. */
const listingPages = (base: ListingBase): Item[] => [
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

function navFor(pathname: string, role: string, newLeads?: number): { title: string; items: Item[] } {
  if (pathname.startsWith('/dashboard/admin'))
    return {
      title: role === 'SUPER_ADMIN' ? 'Admin' : 'Moderation',
      items: ADMIN.filter((i) => !i.roles || i.roles.includes(role)),
    };
  if (pathname.startsWith('/dashboard/school'))
    return { title: 'My school', items: listing('/dashboard/school', newLeads) };
  if (pathname.startsWith('/dashboard/institution'))
    return { title: 'My institution', items: listing('/dashboard/institution', newLeads) };
  if (pathname.startsWith('/dashboard/provider')) return { title: 'Provider', items: PROVIDER };
  return { title: 'My account', items: LEARNER };
}

/** Extra sections a role can switch to (e.g. a school admin who also sells materials). */
function switches(role: string): { href: string; label: string }[] {
  const out: { href: string; label: string }[] = [];
  if (role === 'SCHOOL_ADMIN' || role === 'SCHOOL_STAFF')
    out.push({ href: '/dashboard/school', label: 'My school' });
  if (role === 'INSTITUTION_ADMIN' || role === 'INSTITUTION_STAFF')
    out.push({ href: '/dashboard/institution', label: 'My institution' });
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

/** Every page this role can open, for the search box (sections it can switch to included). */
function searchItems(role: string): (Item & { group: string })[] {
  const groups: { title: string; items: Item[] }[] = [];
  if (role === 'SCHOOL_ADMIN' || role === 'SCHOOL_STAFF')
    groups.push({ title: 'My school', items: listingPages('/dashboard/school') });
  if (role === 'INSTITUTION_ADMIN' || role === 'INSTITUTION_STAFF')
    groups.push({ title: 'My institution', items: listingPages('/dashboard/institution') });
  if (['PROVIDER', 'SCHOOL_ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN'].includes(role))
    groups.push({ title: 'Sell materials', items: PROVIDER });
  if (role === 'MODERATOR' || role === 'SUPER_ADMIN')
    groups.push({
      title: role === 'SUPER_ADMIN' ? 'Admin' : 'Moderation',
      items: ADMIN.filter((i) => !i.roles || i.roles.includes(role)),
    });
  groups.push({ title: 'My account', items: LEARNER.filter((i) => i.href !== '/dashboard') });
  return groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));
}

/**
 * Sidebar links (owner's reference): large rows, the active one a green pill with white text.
 */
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
  const hit = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const active = items
    .map((i) => {
      const paths = i.exact ? [] : [i.href, ...(i.match ?? [])].filter(hit);
      const len = i.exact
        ? pathname === i.href
          ? i.href.length
          : -1
        : Math.max(-1, ...paths.map((x) => x.length));
      return { href: i.href, len };
    })
    .filter((x) => x.len >= 0)
    .sort((a, b) => b.len - a.len)[0]?.href;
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
                'group flex min-h-12 items-center gap-3.5 rounded-[10px] px-4 text-[15px] transition-colors focus-visible:outline-offset-[-3px]',
                on
                  ? 'bg-[#2a7a4f] font-semibold text-white shadow-[0_6px_16px_-6px_rgba(42,122,79,0.8)]'
                  : 'font-medium text-white/85 hover:bg-white/[0.07] hover:text-white',
              )}
            >
              <i.icon
                className={cn('size-5 shrink-0', on ? 'text-white' : 'text-white/70 group-hover:text-white')}
                aria-hidden
              />
              <span className="truncate">{i.label}</span>
              {i.badge ? (
                <span
                  className={cn(
                    'ml-auto min-w-6 rounded-full px-2 py-0.5 text-center text-[12px] font-bold tabular-nums',
                    on ? 'bg-white text-[#14532d]' : 'bg-orange text-on-orange',
                  )}
                >
                  {i.badge}
                  <span className="sr-only"> new</span>
                </span>
              ) : null}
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
        className="relative inline-flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-white hover:shadow-sm"
      >
        <Bell className="size-[22px]" aria-hidden />
        <span className="sr-only">Notifications</span>
        {notes?.unread ? (
          <span className="absolute top-1.5 right-1.5 h-[18px] min-w-[18px] rounded-full bg-[#2a7a4f] px-1 text-center text-[11px] leading-[18px] font-bold text-white ring-2 ring-page">
            {notes.unread}
            <span className="sr-only"> unread</span>
          </span>
        ) : null}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[16px] bg-white shadow-[0_20px_50px_-12px_rgba(16,24,40,0.25)] ring-1 ring-black/5">
          <div className="flex items-center justify-between px-4 py-3">
            <p className="font-semibold">Notifications</p>
            <Link href="/dashboard/notifications" className="text-sm font-semibold text-navy hover:underline">
              See all
            </Link>
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {(notes?.items ?? []).slice(0, 8).map((n) => (
              <li key={n.id}>
                <Link
                  href={n.link ?? '/dashboard/notifications'}
                  className="flex gap-3 px-4 py-3 hover:bg-page"
                >
                  <span
                    aria-hidden
                    className={cn(
                      'mt-1.5 size-2 shrink-0 rounded-full',
                      n.readAt ? 'bg-transparent' : 'bg-[#2a7a4f]',
                    )}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    <span className="line-clamp-2 block text-sm text-muted">{n.body}</span>
                  </span>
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

/**
 * Search box in the top bar: finds any dashboard page by name and jumps there (Ctrl/⌘ + K opens it anywhere).
 * A combobox with a listbox of results, arrow keys and Enter.
 */
function DashSearch({ role, compact }: { role: string; compact?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const all = useMemo(() => searchItems(role), [role]);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = t
      ? all.filter((i) => i.label.toLowerCase().includes(t) || i.group.toLowerCase().includes(t))
      : all;
    return list.slice(0, 8);
  }, [q, all]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
        input.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, []);
  useEffect(() => setHi(0), [q]);

  const go = (href: string) => {
    setOpen(false);
    setQ('');
    input.current?.blur();
    router.push(href);
  };

  return (
    <div ref={box} className={cn('relative', compact ? 'w-full' : 'w-[min(420px,34vw)]')}>
      <label className="flex h-12 items-center gap-3 rounded-[14px] bg-white px-4 shadow-[0_2px_10px_-4px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] transition-shadow focus-within:shadow-[0_0_0_4px_rgba(42,122,79,0.15)] focus-within:ring-[#2a7a4f]/60">
        <span className="sr-only">Search the dashboard</span>
        <input
          ref={input}
          role="combobox"
          aria-expanded={open}
          aria-controls="dash-search-list"
          aria-autocomplete="list"
          aria-activedescendant={open && results[hi] ? `dash-search-${hi}` : undefined}
          value={q}
          placeholder="Search here"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHi((h) => Math.min(h + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHi((h) => Math.max(h - 1, 0));
            } else if (e.key === 'Enter' && results[hi]) {
              e.preventDefault();
              go(results[hi].href);
            } else if (e.key === 'Escape') setOpen(false);
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
        />
        <kbd className="hidden rounded-[6px] bg-page px-1.5 py-0.5 text-[11px] font-semibold text-muted xl:inline">
          Ctrl K
        </kbd>
        <Search className="size-5 shrink-0 text-ink" aria-hidden />
      </label>
      {open && (
        <ul
          id="dash-search-list"
          role="listbox"
          aria-label="Pages"
          className="absolute right-0 left-0 z-40 mt-2 max-h-[60vh] overflow-y-auto rounded-[16px] bg-white p-1.5 shadow-[0_20px_50px_-12px_rgba(16,24,40,0.25)] ring-1 ring-black/5"
        >
          {results.length === 0 && (
            <li className="px-3 py-4 text-center text-sm text-muted">No page found</li>
          )}
          {results.map((r, i) => (
            <li
              key={`${r.group}-${r.href}`}
              id={`dash-search-${i}`}
              role="option"
              aria-selected={i === hi}
              onMouseEnter={() => setHi(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                go(r.href);
              }}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-[11px] px-3 py-2.5',
                i === hi ? 'bg-[#eaf5ee]' : '',
              )}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-page text-[#2a7a4f]">
                <r.icon className="size-[18px]" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-ink">{r.label}</span>
                <span className="block truncate text-[12px] text-muted">{r.group}</span>
              </span>
              {i === hi && <CornerDownLeft className="size-4 text-muted" aria-hidden />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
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

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

/** Name card at the foot of the sidebar, with a small menu (account, view site, log out). */
function ProfileCard({ name, phone, onLogout }: { name: string; phone: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="relative flex items-center gap-3 border-t border-white/10 pt-5">
      <span
        aria-hidden
        className="grid size-11 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#2a7a4f,#5fc48a)] text-[15px] font-bold text-white ring-2 ring-white/15"
      >
        {initials(name)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-white">{name}</p>
        <Link
          href="/dashboard/settings"
          className="text-[13px] text-white/85 hover:text-white hover:underline"
        >
          View profile
        </Link>
      </div>
      <button
        type="button"
        aria-label="More"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="grid size-10 place-items-center rounded-full text-white hover:bg-white/10"
      >
        <MoreVertical className="size-5" aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 bottom-full z-40 mb-2 w-56 overflow-hidden rounded-[14px] bg-white p-1.5 text-ink shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)]">
          <p className="truncate px-3 pt-1.5 pb-2 text-[12px] text-muted">{phone}</p>
          <Link
            href="/dashboard/settings"
            className="flex min-h-10 items-center gap-2.5 rounded-[10px] px-3 text-sm hover:bg-page"
          >
            <Settings className="size-4" aria-hidden /> Account settings
          </Link>
          <Link
            href="/"
            className="flex min-h-10 items-center gap-2.5 rounded-[10px] px-3 text-sm hover:bg-page"
          >
            <ExternalLink className="size-4" aria-hidden /> View site
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-sm text-bad hover:bg-bad-bg"
          >
            <LogOut className="size-4" aria-hidden /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { dark, toggle } = useDashTheme();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState('');
  const role = user?.role ?? 'LEARNER';
  const portal = pathname.startsWith('/dashboard/school')
    ? 'school'
    : pathname.startsWith('/dashboard/institution')
      ? 'institution'
      : null;
  const { data: leads, reload: reloadLeads } = useApi<{ counts: Record<string, number> }>(
    user && portal ? `/enquiries/inbox/${portal}?status=NEW` : null,
  );
  const nav = navFor(pathname, role, leads?.counts.NEW);
  const other = switches(role).filter((s) => !pathname.startsWith(s.href));
  const { data: notes, reload } = useApi<Notes>(user ? '/notifications' : null);

  useEffect(() => {
    setOpen(false);
    void reload();
    void reloadLeads();
  }, [pathname, reload, reloadLeads]);
  useEffect(
    () =>
      setToday(
        new Date().toLocaleDateString('en-GB', {
          timeZone: 'Africa/Kampala',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
      ),
    [],
  );

  const side = (onNavigate?: () => void) => (
    <div className="flex min-h-full flex-col">
      <p className="px-4 pb-2 text-[12px] font-semibold tracking-[0.12em] text-white/85 uppercase">
        {nav.title}
      </p>
      <NavList items={nav.items} pathname={pathname} onNavigate={onNavigate} />
      {other.length > 0 && (
        <>
          <p className="mt-7 px-4 pb-2 text-[12px] font-semibold tracking-[0.12em] text-white/85 uppercase">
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
                  onClick={onNavigate}
                  className="flex min-h-11 items-center gap-3.5 rounded-[10px] px-4 text-[14px] font-medium text-white/85 hover:bg-white/[0.07] hover:text-white"
                >
                  <ArrowLeftRight className="size-[18px] text-white/70" aria-hidden />
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-auto space-y-5 pt-8">
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="flex min-h-12 items-center gap-3.5 rounded-[10px] bg-white/[0.06] px-4 text-[15px] font-medium text-white hover:bg-white/[0.1]"
        >
          <LifeBuoy className="size-5 text-white/85" aria-hidden /> Help &amp; support
        </a>
        <button
          type="button"
          onClick={() => void logout()}
          className="flex min-h-12 w-full items-center gap-3.5 rounded-[10px] bg-white/[0.06] px-4 text-[15px] font-semibold text-white hover:bg-white/[0.1]"
        >
          <LogOut className="size-5" aria-hidden /> Logout
        </button>
        {user && <ProfileCard name={user.name} phone={user.phone} onLogout={() => void logout()} />}
      </div>
    </div>
  );

  const firstName = user?.name.split(' ')[0];

  return (
    <div
      className={cn(
        'dash-shell min-h-dvh bg-page lg:grid lg:grid-cols-[280px_minmax(0,1fr)]',
        dark && 'dash-dark',
      )}
    >
      <aside className="on-green sticky top-0 hidden h-dvh flex-col bg-[#100e0f] px-5 pt-8 pb-6 lg:flex">
        <Logo className="mb-9 block px-3 text-[22px]" />
        <nav aria-label="Dashboard" className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
          {side()}
        </nav>
      </aside>

      <div className="min-w-0 overflow-x-clip">
        <header className="sticky top-0 z-30 flex min-h-[72px] items-center gap-3 border-b border-black/[0.06] bg-page/95 px-3 py-3 md:px-8 lg:min-h-[96px]">
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-[12px] hover:bg-white lg:hidden"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu aria-hidden />
          </button>
          <div className="flex min-w-0 items-center gap-4">
            <p className="truncate text-[20px] font-black tracking-[-0.02em] text-ink md:text-[26px]">
              Hello{firstName ? ` ${firstName}` : ''}
            </p>
            {today && (
              <p className="hidden items-center gap-2 text-[15px] whitespace-nowrap text-muted md:flex">
                <ChevronsRight className="size-5" aria-hidden />
                {today}
              </p>
            )}
          </div>
          <div className="ml-auto flex items-center gap-1.5 md:gap-3">
            <Link
              href="/"
              className="hidden min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-navy hover:bg-white hover:shadow-sm xl:inline-flex"
            >
              <ExternalLink className="size-4" aria-hidden /> View site
            </Link>
            <button
              type="button"
              onClick={toggle}
              aria-pressed={dark}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={dark ? 'Light mode' : 'Dark mode'}
              className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-white hover:shadow-sm"
            >
              {dark ? (
                <Sun className="size-[22px]" aria-hidden />
              ) : (
                <Moon className="size-[22px]" aria-hidden />
              )}
            </button>
            {user && <NotificationsBell notes={notes} />}
            <div className="hidden md:block">
              <DashSearch role={role} />
            </div>
          </div>
        </header>
        <div className="px-3 pt-3 md:hidden">
          <DashSearch role={role} compact />
        </div>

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
            <div className="on-green absolute inset-y-0 left-0 flex w-[min(19rem,88vw)] flex-col overflow-y-auto bg-[#100e0f] px-4 pt-5 pb-5">
              <div className="mb-6 flex items-center justify-between pl-3">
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
              <nav aria-label="Dashboard" className="flex-1">
                {side(() => setOpen(false))}
              </nav>
            </div>
          </div>
        )}

        <main id="main" className="dash-main max-w-[1680px] px-3 py-5 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
