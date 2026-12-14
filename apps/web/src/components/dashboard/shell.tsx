'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  ChevronRight,
  ChevronsUpDown,
  CornerDownLeft,
  ExternalLink,
  LifeBuoy,
  Bell,
  BookOpen,
  Building2,
  ClipboardCheck,
  ClipboardList,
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
    ...(base === '/dashboard/school'
      ? [{ href: `${base}/applications`, label: 'Applications', icon: ClipboardList }]
      : []),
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
        { href: `${base}/applications`, label: 'Online applications', icon: ClipboardList },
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
 * Sidebar links on the green sidebar (dashboard redesign, 2026-12-14): white text rows; the active one a white pill
 * with green text and an orange mark at its left edge.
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
    <ul className="space-y-0.5">
      {items.map((i) => {
        const on = active === i.href;
        return (
          <li key={i.href}>
            <Link
              href={i.href}
              onClick={onNavigate}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'group relative flex min-h-11 items-center gap-3 rounded-[11px] px-3 text-[14.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#ffc46e]',
                on
                  ? 'bg-white font-bold text-navy shadow-[0_6px_16px_-8px_rgba(0,0,0,.45)] before:absolute before:top-3 before:bottom-3 before:left-0 before:w-[3px] before:rounded-r-full before:bg-orange'
                  : 'font-medium text-white/90 hover:bg-white/10 hover:text-white',
              )}
            >
              <i.icon
                className={cn(
                  'size-[19px] shrink-0',
                  on ? 'text-navy' : 'text-white/85 group-hover:text-white',
                )}
                aria-hidden
              />
              <span className="truncate">{i.label}</span>
              {i.badge ? (
                <span className="ml-auto min-w-6 rounded-full bg-orange px-2 py-0.5 text-center text-[12px] font-bold text-on-orange tabular-nums">
                  {i.badge}
                  <span className="sr-only"> new</span>
                </span>
              ) : i.match && i.match.length > 1 ? (
                <ChevronRight
                  className={cn('ml-auto size-4 shrink-0', on ? 'text-navy' : 'text-white/85')}
                  aria-hidden
                />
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
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={iconBtn}>
        <Bell className="size-[18px]" aria-hidden />
        <span className="sr-only">Notifications</span>
        {notes?.unread ? (
          <span className="absolute -top-1.5 -right-1.5 h-[18px] min-w-[18px] rounded-full bg-orange px-1 text-center text-[11px] leading-[18px] font-bold text-on-orange ring-2 ring-white">
            {notes.unread}
            <span className="sr-only"> unread</span>
          </span>
        ) : null}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[10px] border border-line bg-white shadow-[0_12px_32px_-16px_rgba(15,63,34,.3)]">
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
    <div ref={box} className={cn('relative', compact ? 'w-full' : 'w-[min(340px,30vw)]')}>
      <label className="flex h-10 items-center gap-2.5 rounded-[11px] border border-[#e1e6eb] bg-[#f6f8fa] px-3 transition-colors focus-within:border-[#2a7a4f]/60 focus-within:bg-white">
        <Search className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="sr-only">Search the dashboard</span>
        <input
          ref={input}
          role="combobox"
          aria-expanded={open}
          aria-controls="dash-search-list"
          aria-autocomplete="list"
          aria-activedescendant={open && results[hi] ? `dash-search-${hi}` : undefined}
          value={q}
          placeholder="Search"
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
          className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted"
        />
        <kbd className="hidden rounded-[6px] bg-page px-1.5 py-0.5 text-[11px] font-semibold text-muted xl:inline">
          Ctrl K
        </kbd>
      </label>
      {open && (
        <ul
          id="dash-search-list"
          role="listbox"
          aria-label="Pages"
          className="absolute right-0 left-0 z-40 mt-2 max-h-[60vh] overflow-y-auto rounded-[10px] border border-line bg-white p-1.5 shadow-[0_12px_32px_-16px_rgba(15,63,34,.3)]"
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

/** Square bordered icon button in the top bar. */
const iconBtn =
  'relative inline-flex size-10 items-center justify-center rounded-[11px] border border-[#e1e6eb] bg-white text-ink transition-colors hover:border-[#c9d3dc] hover:bg-page hover:text-navy';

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

/** Avatar at the top right with a small menu (account, view site, log out). */
function ProfileMenu({ name, phone, onLogout }: { name: string; phone: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const row = 'flex min-h-10 w-full items-center gap-2.5 rounded-[8px] px-3 text-sm hover:bg-page';
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Account menu for ${name}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="grid size-10 place-items-center rounded-full bg-navy text-[14px] font-bold text-white ring-2 ring-[#e6f4ea] hover:bg-navy-deep"
      >
        {initials(name)}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-[10px] border border-line bg-white p-1.5 text-ink shadow-[0_12px_32px_-16px_rgba(15,63,34,.3)]">
          <div className="px-3 pt-1.5 pb-2">
            <p className="truncate text-[14px] font-semibold">{name}</p>
            <p className="truncate text-[12px] text-muted">{phone}</p>
          </div>
          <Link href="/dashboard/settings" className={row}>
            <Settings className="size-4" aria-hidden /> Account settings
          </Link>
          <Link href="/" className={row}>
            <ExternalLink className="size-4" aria-hidden /> View site
          </Link>
          <button type="button" onClick={onLogout} className={cn(row, 'text-bad hover:bg-bad-bg')}>
            <LogOut className="size-4" aria-hidden /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

/** Role names for the box at the top of the sidebar. */
const ROLE_LABEL: Record<string, string> = {
  LEARNER: 'Parent / student',
  SCHOOL_ADMIN: 'School admin',
  SCHOOL_STAFF: 'School staff',
  INSTITUTION_ADMIN: 'Institution admin',
  INSTITUTION_STAFF: 'Institution staff',
  PROVIDER: 'Provider',
  MODERATOR: 'Moderator',
  SUPER_ADMIN: 'Super admin',
};

/** Page title for the breadcrumb and the greeting banner: the section's name. */
export function useDashSection() {
  const pathname = usePathname();
  const { user } = useAuth();
  return navFor(pathname, user?.role ?? 'LEARNER');
}

/**
 * The box at the top of the sidebar: which section this is and the user's role. When the user can switch to other
 * sections (a school admin who also sells materials), it opens a short list of them.
 */
function SectionSwitch({
  title,
  role,
  other,
  onNavigate,
}: {
  title: string;
  role: string;
  other: { href: string; label: string }[];
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  const head = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-orange text-on-orange">
        <Building2 className="size-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[14px] font-bold text-white">{title}</span>
        <span className="block truncate text-[12px] text-white/85">{ROLE_LABEL[role] ?? role}</span>
      </span>
    </>
  );
  if (!other.length)
    return (
      <div className="flex items-center gap-2.5 rounded-[12px] bg-white/[0.08] p-2.5 ring-1 ring-white/12">
        {head}
      </div>
    );
  return (
    <div className="rounded-[12px] bg-white/[0.08] ring-1 ring-white/12">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center gap-2.5 p-2.5"
      >
        {head}
        <ChevronsUpDown className="size-4 shrink-0 text-white/85" aria-hidden />
        <span className="sr-only">Switch section</span>
      </button>
      {open && (
        <ul className="border-t border-white/12 p-1.5">
          {other.map((s) => (
            <li key={s.href}>
              <Link
                href={s.href}
                onClick={onNavigate}
                className="flex min-h-10 items-center gap-2.5 rounded-[9px] px-2.5 text-[14px] font-medium text-white/90 hover:bg-white/10 hover:text-white"
              >
                <ArrowLeftRight className="size-4 text-white/85" aria-hidden />
                {s.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const groupHead = 'px-3 pt-6 pb-2 text-[11px] font-bold tracking-[0.1em] text-white/85 uppercase';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { dark, toggle } = useDashTheme();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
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
  const other = [
    ...switches(role).filter((s) => !pathname.startsWith(s.href)),
    ...(role !== 'LEARNER' && !pathname.startsWith('/dashboard/enquiries')
      ? [{ href: '/dashboard/enquiries', label: 'My account' }]
      : []),
  ];
  const { data: notes, reload } = useApi<Notes>(user ? '/notifications' : null);

  useEffect(() => {
    setOpen(false);
    void reload();
    void reloadLeads();
  }, [pathname, reload, reloadLeads]);

  const side = (onNavigate?: () => void) => (
    <div className="flex min-h-full flex-col">
      <SectionSwitch title={nav.title} role={role} other={other} onNavigate={onNavigate} />
      <p className={groupHead}>Main</p>
      <NavList items={nav.items} pathname={pathname} onNavigate={onNavigate} />

      <p className={groupHead}>Help</p>
      <ul className="space-y-0.5">
        <li>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="group flex min-h-11 items-center gap-3 rounded-[11px] px-3 text-[14.5px] font-medium text-white/90 hover:bg-white/10 hover:text-white"
          >
            <LifeBuoy className="size-[19px] text-white/85 group-hover:text-white" aria-hidden /> Help &amp;
            support
          </a>
        </li>
        <li>
          <button
            type="button"
            onClick={() => void logout()}
            className="group flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[11px] px-3 text-[14.5px] font-medium text-white/90 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="size-[19px] text-white/85 group-hover:text-white" aria-hidden /> Log out
          </button>
        </li>
      </ul>
      {user && (
        <div className="mt-auto pt-6">
          <div className="flex items-center gap-3 rounded-[14px] bg-white/[0.08] p-3 ring-1 ring-white/12">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-orange text-[14px] font-extrabold text-on-orange">
              {initials(user.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-bold text-white">{user.name}</span>
              <span className="block truncate text-[12px] text-white/85">{user.phone}</span>
            </span>
            <Link
              href="/dashboard/settings"
              onClick={onNavigate}
              className="grid size-9 shrink-0 place-items-center rounded-[9px] text-white/90 hover:bg-white/10 hover:text-white"
              title="Account settings"
            >
              <Settings className="size-[18px]" aria-hidden />
              <span className="sr-only">Account settings</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      className={cn(
        'dash-shell min-h-dvh bg-page lg:grid lg:grid-cols-[264px_minmax(0,1fr)]',
        dark && 'dash-dark',
      )}
    >
      <aside className="dash-side on-green sticky top-0 hidden h-dvh flex-col px-4 pt-5 pb-4 lg:flex">
        <Logo className="mb-6 block px-2 text-[19px]" />
        <nav
          aria-label="Dashboard"
          className="-mr-2 min-h-0 flex-1 overflow-y-auto pr-2 [scrollbar-width:thin]"
        >
          {side()}
        </nav>
      </aside>

      <div className="min-w-0 overflow-x-clip">
        <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b border-[#e6eaef] bg-white/90 px-3 py-3 backdrop-blur-md md:gap-3 md:px-6">
          <button
            type="button"
            className={cn(iconBtn, 'lg:hidden')}
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu className="size-[18px]" aria-hidden />
          </button>
          <div className="hidden md:block">
            <DashSearch role={role} />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/" className={cn(iconBtn, 'max-sm:hidden')} title="View site">
              <ExternalLink className="size-[18px]" aria-hidden />
              <span className="sr-only">View site</span>
            </Link>
            <button
              type="button"
              onClick={toggle}
              aria-pressed={dark}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={dark ? 'Light mode' : 'Dark mode'}
              className={iconBtn}
            >
              {dark ? (
                <Sun className="size-[18px]" aria-hidden />
              ) : (
                <Moon className="size-[18px]" aria-hidden />
              )}
            </button>
            {user && <NotificationsBell notes={notes} />}
            {user && <ProfileMenu name={user.name} phone={user.phone} onLogout={() => void logout()} />}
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
            <div className="dash-side on-green absolute inset-y-0 left-0 flex w-[min(18rem,88vw)] flex-col overflow-y-auto px-4 pt-4 pb-5">
              <div className="mb-4 flex items-center justify-between pl-2">
                <Logo />
                <button
                  type="button"
                  className="grid size-10 place-items-center rounded-[10px] text-white ring-1 ring-white/25 hover:bg-white/10"
                  aria-label="Close menu"
                  onClick={() => setOpen(false)}
                >
                  <X className="size-[18px]" aria-hidden />
                </button>
              </div>
              <nav aria-label="Dashboard" className="flex flex-1 flex-col">
                {side(() => setOpen(false))}
              </nav>
            </div>
          </div>
        )}

        <main id="main" className="dash-main max-w-[1600px] px-3 py-5 md:px-7 md:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
