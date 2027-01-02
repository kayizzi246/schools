'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  ArrowLeftRight,
  BarChart3,
  ChevronDown,
  CircleHelp,
  CornerDownLeft,
  ExternalLink,
  Bell,
  BookOpen,
  Ellipsis,
  Building2,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileText,
  Globe,
  GraduationCap,
  HandCoins,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Map,
  Megaphone,
  Menu,
  Plus,
  Rocket,
  School,
  MessageSquare,
  Moon,
  Music,
  Receipt,
  Search,
  Settings,
  Star,
  Sun,
  Trophy,
  Upload,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { Logo } from '@/components/layout/logo';
import { tabGroups } from '@/components/portal/section-tabs';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { SITE_CONTENT_DEFAULTS, type SiteContent } from '@edu/shared';
import { contactHref } from '@/lib/contact';
import { NOTES_CHANGED } from '@/lib/notes';
import { BottomTabs } from './bottom-tabs';
import { ADMIN_INSTITUTIONS, ADMIN_SCHOOLS, acting as actingOn } from '@/lib/acting';
import { useApi } from '@/lib/use-api';
import { PlanAlerts, SalesContext, nextPlan, useSales, type Sales } from '@/components/portal/sales';
import { cn } from '@/lib/utils';
import { SuperLook, firstName, sectionRoot } from './ui';

type Item = {
  href: string;
  label: string;
  icon: typeof Bell;
  exact?: boolean;
  roles?: string[];
  /** Pages under this item: the sidebar opens them as a list. */
  sub?: { href: string; label: string }[];
  /** Small count after the label (new leads). */
  badge?: number;
};

const LEARNER: Item[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/enquiries', label: 'My messages', icon: MessageSquare },
  { href: '/dashboard/library', label: 'My Library', icon: BookOpen },
  { href: '/dashboard/orders', label: 'Purchases', icon: Receipt },
  { href: '/dashboard/settings', label: 'Account', icon: Settings },
];
type ListingBase = '/dashboard/school' | '/dashboard/institution';

/**
 * Short, task-first menu for schools and institutions (owner, 2026-12-11). Related pages sit behind one item and
 * open as a list under it, and show as tabs at the top of the page (`PortalTabs`).
 */
const listing = (base: ListingBase, newLeads?: number): Item[] => {
  const groups = tabGroups(base === '/dashboard/school' ? 'school' : 'institution');
  const group = (i: number, icon: typeof Bell): Item => ({
    href: groups[i]!.tabs[0]!.href,
    label: groups[i]!.label,
    icon,
    sub: groups[i]!.tabs,
  });
  return [
    { href: base, label: 'Home', icon: LayoutDashboard, exact: true },
    { href: `${base}/enquiries`, label: 'Messages', icon: Inbox, badge: newLeads || undefined },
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
        { href: `${base}/fees`, label: 'School fees', icon: Wallet },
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
  { href: `${base}/analytics`, label: 'My numbers', icon: BarChart3 },
];
/** E-learning: the super admin only (owner, 2026-12-18); no earnings or payouts any more. */
const PROVIDER: Item[] = [
  { href: '/dashboard/provider', label: 'E-learning', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/provider/materials', label: 'All materials', icon: FileText },
  { href: '/dashboard/provider/materials/new', label: 'Upload material', icon: Upload, exact: true },
];
const SUPER = ['SUPER_ADMIN'];
/** Few items, daily tasks first; the rest under "More" (owner, 2026-12-18: make the super admin super easy). */
const ADMIN: Item[] = [
  { href: '/dashboard/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/admin/queue', label: 'Check & approve', icon: ListChecks },
  { href: ADMIN_SCHOOLS, label: 'Schools', icon: School, roles: SUPER },
  { href: ADMIN_INSTITUTIONS, label: 'Institutions', icon: GraduationCap, roles: SUPER },
  { href: '/dashboard/admin/schools/new', label: 'Add a school', icon: Plus, roles: SUPER, exact: true },
  {
    href: '/dashboard/admin/schools/upload',
    label: 'Upload',
    icon: Upload,
    roles: SUPER,
    exact: true,
  },
  { href: '/dashboard/provider', label: 'E-learning', icon: BookOpen, roles: SUPER },
  { href: '/dashboard/admin/users', label: 'Users', icon: Users, roles: SUPER },
  { href: '/dashboard/admin/featured', label: 'Featured', icon: Star, roles: SUPER },
  { href: '/dashboard/admin/marketing', label: 'Marketing', icon: Megaphone, roles: SUPER },
  { href: '/dashboard/admin/website', label: 'Website', icon: Globe, roles: SUPER },
  { href: '/dashboard/admin/plans', label: 'Prices & plans', icon: CreditCard, roles: SUPER },
  {
    href: '/dashboard/admin/lists',
    label: 'More',
    icon: Ellipsis,
    roles: SUPER,
    sub: [
      { href: '/dashboard/admin/lists', label: 'Categories & lists' },
      { href: '/dashboard/admin/payouts', label: 'Payouts' },
      { href: '/dashboard/admin/reports', label: 'Reports' },
      { href: '/dashboard/admin/search', label: 'Search analytics' },
      { href: '/dashboard/admin/audit', label: 'Audit log' },
    ],
  },
];

/** The super admin's one menu, the same on every page: E-learning opens in place, "Add a school" is the big button. */
const SUPER_NAV: Item[] = ADMIN.filter((i) => !i.href.startsWith(`${ADMIN_SCHOOLS}/`)).map((i) =>
  i.href === '/dashboard/admin'
    ? { ...i, label: 'Dashboard' }
    : i.href === ADMIN_SCHOOLS
      ? {
          ...i,
          sub: [
            { href: ADMIN_SCHOOLS, label: 'All schools' },
            { href: `${ADMIN_SCHOOLS}/new`, label: 'Add a school' },
            { href: `${ADMIN_SCHOOLS}/upload`, label: 'Upload schools' },
          ],
        }
      : i.href === ADMIN_INSTITUTIONS
        ? {
            ...i,
            sub: [
              { href: ADMIN_INSTITUTIONS, label: 'All institutions' },
              { href: `${ADMIN_INSTITUTIONS}/new`, label: 'Add an institution' },
            ],
          }
        : i.href === '/dashboard/provider'
          ? {
              ...i,
              sub: PROVIDER.map((p) => ({ href: p.href, label: p.href === i.href ? 'Sales' : p.label })),
            }
          : i,
);

function navFor(pathname: string, role: string, newLeads?: number): { title: string; items: Item[] } {
  if (role === 'SUPER_ADMIN') return { title: 'Admin', items: SUPER_NAV };
  if (pathname.startsWith('/dashboard/admin'))
    return { title: 'Moderation', items: ADMIN.filter((i) => !i.roles || i.roles.includes(role)) };
  if (pathname.startsWith('/dashboard/school'))
    return { title: 'My school', items: listing('/dashboard/school', newLeads) };
  if (pathname.startsWith('/dashboard/institution'))
    return { title: 'My institution', items: listing('/dashboard/institution', newLeads) };
  if (pathname.startsWith('/dashboard/provider')) return { title: 'E-learning', items: PROVIDER };
  return { title: 'My account', items: LEARNER };
}

/** Extra sections a role can switch to (e.g. a school admin who also sells materials). */
function switches(role: string): { href: string; label: string }[] {
  const out: { href: string; label: string }[] = [];
  if (role === 'SCHOOL_ADMIN' || role === 'SCHOOL_STAFF')
    out.push({ href: '/dashboard/school', label: 'My school' });
  if (role === 'INSTITUTION_ADMIN' || role === 'INSTITUTION_STAFF')
    out.push({ href: '/dashboard/institution', label: 'My institution' });
  if (role === 'SUPER_ADMIN') out.push({ href: '/dashboard/provider', label: 'E-learning' });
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
  if (role === 'SUPER_ADMIN') groups.push({ title: 'E-learning', items: PROVIDER });
  if (role === 'MODERATOR' || role === 'SUPER_ADMIN')
    groups.push({
      title: role === 'SUPER_ADMIN' ? 'Admin' : 'Moderation',
      items: ADMIN.filter((i) => !i.roles || i.roles.includes(role)),
    });
  groups.push({ title: 'My account', items: LEARNER.filter((i) => i.href !== '/dashboard') });
  return groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));
}

/** The menu item that matches the page best (so "Upload" wins over "My materials"). */
function activeHref(items: Pick<Item, 'href' | 'exact' | 'sub'>[], pathname: string) {
  const hit = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return items
    .map((i) => {
      const paths = i.exact ? [] : [i.href, ...(i.sub ?? []).map((t) => t.href)].filter(hit);
      const len = i.exact
        ? pathname === i.href
          ? i.href.length
          : -1
        : Math.max(-1, ...paths.map((x) => x.length));
      return { href: i.href, len };
    })
    .filter((x) => x.len >= 0)
    .sort((a, b) => b.len - a.len)[0]?.href;
}

const navRow = 'dash-row flex min-h-12 w-full items-center gap-3.5 px-4 text-[16.5px] font-medium';

/**
 * Sidebar links (owner's reference, 2026-12-28): roomy rows; the active one runs into the page panel. Items with
 * pages under them open and close in place. Collapsed, only the icons show, with the name in a tooltip.
 */
function NavList({
  items,
  pathname,
  collapsed,
  onNavigate,
}: {
  items: Item[];
  pathname: string;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const active = activeHref(items, pathname);
  // Opened or closed by hand; until then the group of the current page is open.
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  return (
    <ul className="space-y-1.5">
      {items.map((i) => {
        const on = active === i.href;
        const icon = <i.icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />;
        if (collapsed)
          return (
            <li key={i.href}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href={i.href}
                    aria-current={on ? 'page' : undefined}
                    aria-label={i.label}
                    className={cn(navRow, 'relative justify-center px-0')}
                  >
                    {icon}
                    {i.badge ? (
                      <span className="absolute top-2 right-3 size-2.5 rounded-full bg-orange" />
                    ) : null}
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {i.label}
                  {i.badge ? ` (${i.badge} new)` : ''}
                </TooltipContent>
              </Tooltip>
            </li>
          );
        if (i.sub && i.sub.length > 1) {
          const open = opened[i.href] ?? on;
          return (
            <li key={i.href}>
              <button
                type="button"
                aria-expanded={open}
                data-on={(on && !open) || undefined}
                onClick={() => setOpened((o) => ({ ...o, [i.href]: !open }))}
                className={cn(navRow, 'cursor-pointer text-left')}
              >
                {icon}
                <span className="min-w-0 flex-1 truncate">{i.label}</span>
                <ChevronDown
                  className={cn('size-[18px] shrink-0 transition-transform', open && 'rotate-180')}
                  strokeWidth={1.75}
                  aria-hidden
                />
              </button>
              {open && (
                <ul className="mt-1 space-y-1 pl-[34px]">
                  {i.sub.map((t) => (
                    <li key={t.href}>
                      <Link
                        href={t.href}
                        onClick={onNavigate}
                        aria-current={activeHref(i.sub!, pathname) === t.href ? 'page' : undefined}
                        className="dash-row flex min-h-10 items-center px-4 text-[15.5px]"
                      >
                        {t.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        }
        return (
          <li key={i.href}>
            <Link
              href={i.href}
              onClick={onNavigate}
              aria-current={on ? 'page' : undefined}
              className={navRow}
            >
              {icon}
              <span className="min-w-0 flex-1 truncate">{i.label}</span>
              {i.badge ? (
                <span className="min-w-6 rounded-full bg-orange px-2 py-0.5 text-center text-[13.5px] text-on-orange tabular-nums">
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

/** Bell in the top bar: the latest notifications in a dropdown menu (shadcn/ui). */
function NotificationsBell({ notes, dark }: { notes: Notes | undefined; dark: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={iconBtn}>
        <span className="sr-only">Notifications</span>
        <Bell className="size-[21px]" strokeWidth={1.75} aria-hidden />
        {notes?.unread ? (
          <span className="absolute top-0 right-0 h-[18px] min-w-[18px] rounded-full bg-orange px-1 text-center text-[12px] leading-[18px] text-on-orange">
            {notes.unread}
            <span className="sr-only"> unread</span>
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className={cn('w-[min(23rem,calc(100vw-2rem))] p-0', dark && 'dash-dark')}
      >
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-[15px] font-semibold">Notifications</p>
          {notes?.unread ? (
            <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[13px] font-medium text-ok">
              {notes.unread} new
            </span>
          ) : null}
        </div>
        <DropdownMenuSeparator className="mx-0 my-0" />
        <div className="max-h-96 overflow-y-auto p-1.5">
          {(notes?.items ?? []).slice(0, 8).map((n) => (
            <DropdownMenuItem key={n.id} asChild className="items-start py-2.5">
              <Link href={n.link ?? '/dashboard/notifications'}>
                <span
                  aria-hidden
                  className={cn(
                    'mt-1.5 size-2 shrink-0 rounded-full',
                    n.readAt ? 'bg-transparent' : 'bg-[#2a7a4f]',
                  )}
                />
                <span className="min-w-0">
                  <span className="block text-[14px] font-semibold">{n.title}</span>
                  <span className="line-clamp-2 block text-[13.5px] text-muted">{n.body}</span>
                </span>
              </Link>
            </DropdownMenuItem>
          ))}
          {notes && notes.items.length === 0 && (
            <p className="px-3 py-5 text-center text-[14px] text-muted">Nothing yet</p>
          )}
        </div>
        <DropdownMenuSeparator className="mx-0 my-0" />
        <DropdownMenuItem asChild className="m-1.5 justify-center font-semibold text-navy">
          <Link href="/dashboard/notifications">See all notifications</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Command menu (shadcn/ui + cmdk): finds any dashboard page by name and jumps there. One per page; opens from the
 * search buttons in the top bar or with Ctrl/⌘ + K anywhere in the dashboard.
 */
function DashCommand({
  role,
  open,
  setOpen,
}: {
  role: string;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const router = useRouter();
  const all = useMemo(() => searchItems(role), [role]);
  const groups = useMemo(() => {
    const m = new globalThis.Map<string, typeof all>();
    for (const i of all) m.set(i.group, [...(m.get(i.group) ?? []), i]);
    return [...m.entries()];
  }, [all]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [setOpen]);
  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Search the dashboard">
      <CommandInput placeholder="Type a page name…" />
      <CommandList>
        <CommandEmpty>No page found.</CommandEmpty>
        {groups.map(([g, items]) => (
          <CommandGroup key={g} heading={g}>
            {items.map((r) => (
              <CommandItem
                key={`${g}-${r.href}`}
                value={`${r.label} ${g}`}
                onSelect={() => {
                  setOpen(false);
                  router.push(r.href);
                }}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[#f2f5f3] text-[#2a7a4f]">
                  <r.icon className="size-4" aria-hidden />
                </span>
                <span className="flex-1 truncate font-medium">{r.label}</span>
                <CornerDownLeft
                  className="size-4 text-muted opacity-0 [[data-selected=true]_&]:opacity-100"
                  aria-hidden
                />
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}

/** A title in front of a name. */
const TITLE = /^(dr|prof|mr|mrs|ms|miss|rev|fr|sr|eng|hon|hajji|hajjat)\.?\s+/i;

/** Icon button in the top bar. */
const iconBtn =
  'dash-row relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[8px]';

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

/** Wide sidebar or icons only (desktop); remembered on this device. */
function useCollapsed() {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => setCollapsed(localStorage.getItem('dash-sidebar') === 'icons'), []);
  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem('dash-sidebar', c ? 'wide' : 'icons');
      return !c;
    });
  return { collapsed, toggle };
}

function initials(name: string) {
  return name
    .replace(TITLE, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

/** Avatar at the top right with the account menu (shadcn/ui dropdown menu). */
function ProfileMenu({
  name,
  sub,
  dark,
  helpHref,
  onTheme,
  onLogout,
}: {
  name: string;
  sub: string;
  dark: boolean;
  /** WhatsApp, phone or email of our team; null while none is filled in. */
  helpHref: string | null;
  onTheme: () => void;
  onLogout: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn('ml-1 shrink-0 cursor-pointer rounded-full')}>
        <Avatar className="size-9">
          <AvatarFallback className="dash-cta text-[15px] font-medium">{initials(name)}</AvatarFallback>
        </Avatar>
        <span className="sr-only">Account menu for {name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={cn('w-64', dark && 'dash-dark')}>
        <DropdownMenuLabel>
          <span className="block truncate text-[15.5px] font-medium">{name}</span>
          <span className="block truncate text-[14px] font-normal text-muted">{sub}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/dashboard/settings">
            <Settings aria-hidden /> Account settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/">
            <ExternalLink aria-hidden /> View site
          </Link>
        </DropdownMenuItem>
        {helpHref && (
          <DropdownMenuItem asChild>
            <a href={helpHref}>
              <CircleHelp aria-hidden /> Help
            </a>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={onTheme} className="sm:hidden">
          {dark ? <Sun aria-hidden /> : <Moon aria-hidden />} {dark ? 'Light mode' : 'Dark mode'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={onLogout}
          className="text-bad data-[highlighted]:bg-bad-bg [&_svg]:text-bad"
        >
          <LogOut aria-hidden /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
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

/**
 * Who is logged in and which section this is, at the top of the menu. When the user can switch to other sections (a
 * school admin's own account), it opens them in a dropdown menu.
 */
function PersonSwitch({
  name,
  title,
  role,
  other,
  dark,
  small,
}: {
  name: string;
  title: string;
  role: string;
  other: { href: string; label: string }[];
  dark: boolean;
  /** Folded menu: only the initials. */
  small?: boolean;
}) {
  const box = cn(
    'dash-row flex min-h-14 w-full items-center gap-3 text-left',
    small ? 'justify-center' : 'px-1.5',
  );
  const inner = (
    <>
      <span
        aria-hidden
        className="dash-orbit relative m-1 grid size-11 shrink-0 place-items-center rounded-full bg-orange text-[16px] font-bold text-on-orange"
      >
        {initials(name) || <UserRound className="size-5" />}
      </span>
      <span className={cn('min-w-0 flex-1 leading-tight', small && 'sr-only')}>
        {/* The whole name, on two or three lines when it is long (owner, 2026-12-28); never cut off. */}
        <span
          className={cn(
            'block font-bold break-words',
            name.length > 34 ? 'text-[14px]' : name.length > 18 ? 'text-[15.5px]' : 'text-[17px]',
          )}
        >
          {name || ROLE_LABEL[role]}
        </span>
        <span className="mt-0.5 block text-[14px] text-muted">{title}</span>
      </span>
    </>
  );
  if (!other.length) return <div className={cn(box, 'pointer-events-none')}>{inner}</div>;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(box, 'cursor-pointer')}>
        {inner}
        <span className="sr-only">: switch section</span>
        {!small && <ChevronDown className="mr-2 size-4 shrink-0" aria-hidden />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className={cn('w-60', dark && 'dash-dark')}>
        <DropdownMenuLabel className="text-muted">{ROLE_LABEL[role] ?? role}. Switch to</DropdownMenuLabel>
        {other.map((s) => (
          <DropdownMenuItem key={s.href} asChild>
            <Link href={s.href}>
              <ArrowLeftRight aria-hidden /> {s.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** "Good morning, Sarah" by the clock in Kampala, and what is new. In the top bar on wide screens. */
function Greeting({ name, fresh }: { name: string; fresh: { n: number; what: string; href: string } }) {
  // After mounting, so server and browser draw the same first page.
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => {
    setHour(
      Number(
        new Date().toLocaleString('en-GB', { timeZone: 'Africa/Kampala', hour: '2-digit', hour12: false }),
      ) % 24,
    );
  }, []);
  if (hour === null || !name) return null;
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  return (
    <div className="dash-hello flex min-w-0 items-baseline gap-x-5 max-lg:hidden">
      <p className="truncate text-[24px] font-[900] tracking-[-0.03em] text-ink xl:text-[27px]">
        Good {part}, <em>{firstName(name)}</em>{' '}
        <span className="dash-wave" aria-hidden>
          👋
        </span>
      </p>
      {fresh.n > 0 && (
        <p className="shrink-0 text-[15.5px] text-muted max-xl:hidden">
          you have{' '}
          <Link href={fresh.href} className="font-medium text-orange-text hover:underline">
            {fresh.n} new {fresh.what}
            {fresh.n === 1 ? '' : 's'}
          </Link>
        </p>
      )}
    </div>
  );
}

/** The one main button at the foot of the menu. Schools and universities: the next plan (none on the top plan). */
function mainAction(
  pathname: string,
  superLook: boolean,
  { kind, overview }: Sales,
): { href: string; label: string; icon: typeof Bell } | null {
  if (superLook) return { href: '/dashboard/admin/schools/new', label: 'Add a school', icon: Plus };
  if (pathname.startsWith('/dashboard/admin'))
    return { href: '/dashboard/admin/queue', label: 'Review the queue', icon: ListChecks };
  if (kind)
    return overview && nextPlan(kind, overview.listing.planCode)
      ? { href: `/dashboard/${kind}/plans`, label: 'Upgrade now', icon: Rocket }
      : null;
  if (pathname.startsWith('/dashboard/provider'))
    return { href: '/dashboard/provider/materials/new', label: 'Upload material', icon: Plus };
  return { href: '/schools', label: 'Find schools', icon: Search };
}

/** Top of the menu: the all-white logo straight on the green (owner, 2026-12-28; before: on a white card). */
function MenuLogo({ small }: { small?: boolean }) {
  return <Logo white height={small ? 'h-8' : 'h-14'} className={small ? 'flex justify-center' : 'ml-1.5'} />;
}

export function DashboardShell({
  children,
  roleHint,
}: {
  children: React.ReactNode;
  /** From the login cookie, until /me has answered. */
  roleHint?: string;
}) {
  const { dark, toggle } = useDashTheme();
  const helpHref = contactHref(
    useApi<SiteContent>('/site-content').data ?? SITE_CONTENT_DEFAULTS,
    'Hello SchoolsPortal UG, I need help with my dashboard.',
  );
  const { collapsed, toggle: toggleSidebar } = useCollapsed();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const role = user?.role ?? (roleHint || 'LEARNER');
  const superLook = role === 'SUPER_ADMIN';
  /** The school or institution the super admin is editing: its plan and prices are needed there too. */
  const acting = superLook ? actingOn(pathname) : null;
  // Notifications are for everybody; a school or institution keeps its own menu there (owner, 2026-12-29).
  const place =
    pathname === '/dashboard/notifications' && /^(SCHOOL|INSTITUTION)_/.test(role)
      ? `/dashboard/${role.startsWith('SCHOOL') ? 'school' : 'institution'}/notifications`
      : pathname;
  const portal = place.startsWith('/dashboard/school')
    ? 'school'
    : place.startsWith('/dashboard/institution')
      ? 'institution'
      : null;
  const { data: leads, reload: reloadLeads } = useApi<{ counts: Record<string, number> }>(
    user && portal ? `/enquiries/inbox/${portal}?status=NEW` : null,
  );
  const sales = useSales(user ? (acting?.kind ?? portal) : null, acting?.id ?? null);
  // Moving between pages (e.g. back from paying on Plans): refresh the plan, so reminders never go stale.
  const salesReload = useRef(sales.reload);
  salesReload.current = sales.reload;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    salesReload.current();
  }, [pathname]);
  const nav = navFor(place, role, leads?.counts.NEW);
  const other = [
    ...switches(role).filter((s) => !place.startsWith(s.href)),
    ...(role !== 'LEARNER' && !pathname.startsWith('/dashboard/enquiries')
      ? [{ href: '/dashboard/enquiries', label: 'My account' }]
      : []),
  ];
  const { data: notes, reload } = useApi<Notes>(user ? '/notifications' : null);

  useEffect(() => {
    panel.current?.scrollTo({ top: 0 }); // the page panel scrolls on its own on desktop: start each page at the top
    setOpen(false);
    void reload();
    void reloadLeads();
  }, [pathname, reload, reloadLeads]);

  // The Notifications page read or deleted some: the number on the bell follows.
  useEffect(() => {
    const again = () => void reload();
    window.addEventListener(NOTES_CHANGED, again);
    return () => window.removeEventListener(NOTES_CHANGED, again);
  }, [reload]);

  // Home pages start on the welcome band: no space above it, and the plan reminders come after it.
  const home = !superLook && pathname === sectionRoot(pathname);
  const action = mainAction(place, superLook, sales);
  const fresh = portal
    ? { n: leads?.counts.NEW ?? 0, what: 'message', href: `/dashboard/${portal}/enquiries?status=NEW` }
    : { n: notes?.unread ?? 0, what: 'notification', href: '/dashboard/notifications' };
  const side = (small: boolean, onNavigate?: () => void) => (
    <>
      <div className="shrink-0 lg:pr-3.5">
        <MenuLogo small={small} />
        <div className="mt-4">
          <PersonSwitch
            name={user?.name ?? ''}
            title={nav.title}
            role={role}
            other={other}
            dark={dark}
            small={small}
          />
        </div>
      </div>
      <p
        className={cn('mt-5 px-3 text-[13.5px] font-medium tracking-[0.04em] text-muted', small && 'sr-only')}
      >
        MAIN MENU
      </p>
      <nav aria-label="Dashboard" className="dash-nav min-h-0 flex-1 max-lg:pt-3">
        <NavList items={nav.items} pathname={pathname} collapsed={small} onNavigate={onNavigate} />
      </nav>
      <div className="shrink-0 pt-2 lg:pr-3.5">
        {action && (
          <Link
            href={action.href}
            onClick={onNavigate}
            aria-label={small ? action.label : undefined}
            title={small ? action.label : undefined}
            className="dash-cta flex min-h-12 items-center justify-center gap-3 rounded-full px-3 text-[16.5px] font-medium"
          >
            <action.icon className="size-5" strokeWidth={1.75} aria-hidden />
            {!small && action.label}
          </Link>
        )}
      </div>
    </>
  );

  return (
    <TooltipProvider delayDuration={150}>
      <MotionConfig reducedMotion="user">
        <div
          className={cn(
            'dash-shell min-h-dvh lg:bg-hero lg:grid lg:h-dvh lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden',
            collapsed ? 'lg:grid-cols-[92px_minmax(0,1fr)]' : 'lg:grid-cols-[280px_minmax(0,1fr)]',
            dark && 'dash-dark',
            superLook && 'dash-super',
          )}
        >
          {/* ── Top bar: the top of the white panel ── */}
          <header className="dash-bar sticky top-0 z-30 flex h-16 items-center gap-1 px-2 sm:gap-1.5 sm:px-4 lg:col-start-2 lg:row-start-1 lg:h-[82px] lg:gap-3 lg:px-7">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger className={cn(iconBtn, 'lg:hidden')} aria-label="Open menu">
                <Menu className="size-[22px]" strokeWidth={1.75} aria-hidden />
              </SheetTrigger>
              <SheetContent
                side="left"
                className={cn(
                  'dash-drawer bg-hero px-3 pt-4 pb-4',
                  dark && 'dash-dark',
                  superLook && 'dash-super',
                )}
                closeLabel="Close menu"
              >
                <SheetTitle className="sr-only">Dashboard menu</SheetTitle>
                {side(false, () => setOpen(false))}
                {helpHref && (
                  <a href={helpHref} className={cn(navRow, 'mt-2 shrink-0')}>
                    <CircleHelp className="size-5 shrink-0" strokeWidth={1.75} aria-hidden /> Help & support
                  </a>
                )}
              </SheetContent>
            </Sheet>
            <button
              type="button"
              onClick={toggleSidebar}
              className={cn(iconBtn, '-ml-2 max-lg:hidden')}
              aria-label={collapsed ? 'Show the full menu' : 'Show only icons in the menu'}
              aria-pressed={collapsed}
              title={collapsed ? 'Full menu' : 'Icons only'}
            >
              <Menu className="size-6" strokeWidth={2} aria-hidden />
            </button>
            <Logo dark={!dark} height="h-9" className="lg:hidden" />
            <Greeting name={user?.name ?? ''} fresh={fresh} />
            <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1.5">
              <button
                type="button"
                onClick={() => setSearching(true)}
                className={iconBtn}
                aria-label="Search pages (Ctrl K)"
                title="Search (Ctrl K)"
              >
                <Search className="size-[21px]" strokeWidth={1.75} aria-hidden />
              </button>
              {user && <NotificationsBell notes={notes} dark={dark} />}
              <button
                type="button"
                onClick={toggle}
                aria-pressed={dark}
                aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
                title={dark ? 'Light mode' : 'Dark mode'}
                className={cn(iconBtn, 'max-sm:hidden')}
              >
                {dark ? (
                  <Sun className="size-[21px]" strokeWidth={1.75} aria-hidden />
                ) : (
                  <Moon className="size-[21px]" strokeWidth={1.75} aria-hidden />
                )}
              </button>
              {user && (
                <ProfileMenu
                  name={user.name}
                  sub={user.email ?? user.phone}
                  dark={dark}
                  helpHref={helpHref}
                  onTheme={toggle}
                  onLogout={() => void logout()}
                />
              )}
              {user && (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className={cn(iconBtn, 'max-lg:hidden')}
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogOut className="size-[22px]" strokeWidth={1.75} aria-hidden />
                </button>
              )}
            </div>
          </header>

          {/* ── The menu, on the black frame ── */}
          <aside className="dash-side relative z-20 hidden min-h-0 flex-col py-5 pl-3.5 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex">
            {side(collapsed)}
          </aside>

          {/* ── The page; on desktop it scrolls on its own ── */}
          <div
            ref={panel}
            className="dash-panel relative min-w-0 overflow-x-clip lg:col-start-2 lg:row-start-2 lg:overflow-y-auto"
          >
            <DashCommand role={role} open={searching} setOpen={setSearching} />
            {user && (
              <BottomTabs
                pathname={place}
                role={role}
                fresh={portal ? (leads?.counts.NEW ?? 0) : 0}
                onMenu={() => setOpen(true)}
              />
            )}
            <main id="main" className="dash-main px-3 pb-24 sm:px-4 lg:px-5 lg:pb-6">
              {/* 1500px on screen: wide screens draw the page at 95% (globals.css). */}
              <div className={'max-w-[1580px] pt-3 md:pt-4'}>
                {!home && <PlanAlerts sales={sales} />}
                <SuperLook value={superLook}>
                  <SalesContext value={sales}>{children}</SalesContext>
                </SuperLook>
              </div>
            </main>
          </div>
        </div>
      </MotionConfig>
    </TooltipProvider>
  );
}
