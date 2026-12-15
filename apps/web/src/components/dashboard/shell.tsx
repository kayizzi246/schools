'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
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
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Map,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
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
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { Logo } from '@/components/layout/logo';
import { SUPPORT_EMAIL } from '@/components/legal/legal-page';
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
import { useApi } from '@/lib/use-api';
import { PlanAlerts, UpgradeButton, useSales } from '@/components/portal/sales';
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

/** The menu item that matches the page best (so "Upload" wins over "My materials"). */
function activeHref(items: Item[], pathname: string) {
  const hit = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return items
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
}

const navRow =
  'group relative flex min-h-12 items-center gap-3.5 rounded-[12px] px-3.5 text-[14px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#ffc46e]';

/**
 * Sidebar links on the dark green sidebar (shadcn/ui sidebar pattern, owner 2026-12-14): roomy rows with an icon; the
 * active one a soft light pill. Collapsed, only the icons show, with the name in a tooltip.
 */
function NavList({
  items,
  pathname,
  collapsed,
  onNavigate,
  merge,
}: {
  items: Item[];
  pathname: string;
  collapsed?: boolean;
  onNavigate?: () => void;
  /** Desktop sidebar: the active row is a white pill that runs into the white page panel (owner's reference). */
  merge?: boolean;
}) {
  const active = activeHref(items, pathname);
  return (
    <ul className="space-y-1">
      {items.map((i) => {
        const on = active === i.href;
        const link = (
          <Link
            href={i.href}
            onClick={onNavigate}
            aria-current={on ? 'page' : undefined}
            aria-label={collapsed ? i.label : undefined}
            className={cn(
              navRow,
              collapsed && 'justify-center px-0',
              on
                ? merge
                  ? cn(
                      'nav-merge dash-frame rounded-r-none font-bold text-navy',
                      collapsed ? '-mr-3.5' : '-mr-5',
                    )
                  : 'bg-white/[0.14] font-semibold text-white'
                : 'font-normal text-white/90 hover:bg-white/[0.07] hover:text-white',
            )}
          >
            <i.icon
              className={cn(
                'size-5 shrink-0',
                on ? (merge ? 'text-[#2a7a4f]' : 'text-[#ffc46e]') : 'text-white/85 group-hover:text-white',
              )}
              aria-hidden
            />
            {collapsed ? (
              i.badge ? (
                <span className="absolute top-1.5 right-2 size-2.5 rounded-full bg-orange ring-2 ring-[#0a0a0a]" />
              ) : null
            ) : (
              <>
                <span className="truncate">{i.label}</span>
                {i.badge ? (
                  <span className="ml-auto min-w-6 rounded-full bg-orange px-2 py-0.5 text-center text-[12px] font-bold text-on-orange tabular-nums">
                    {i.badge}
                    <span className="sr-only"> new</span>
                  </span>
                ) : i.match && i.match.length > 1 ? (
                  <ChevronRight className="ml-auto size-4 shrink-0 text-white/85" aria-hidden />
                ) : null}
              </>
            )}
          </Link>
        );
        return (
          <li key={i.href}>
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">
                  {i.label}
                  {i.badge ? ` (${i.badge} new)` : ''}
                </TooltipContent>
              </Tooltip>
            ) : (
              link
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Bell in the top bar: the latest notifications in a dropdown menu (shadcn/ui). */
function NotificationsBell({ notes }: { notes: Notes | undefined }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={iconBtn}>
        <span className="sr-only">Notifications</span>
        <Bell className="size-[18px]" aria-hidden />
        {notes?.unread ? (
          <span className="absolute -top-1.5 -right-1.5 h-[18px] min-w-[18px] rounded-full bg-orange px-1 text-center text-[11px] leading-[18px] font-bold text-on-orange ring-2 ring-white">
            {notes.unread}
            <span className="sr-only"> unread</span>
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(23rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-[14px] font-semibold">Notifications</p>
          {notes?.unread ? (
            <span className="rounded-full bg-[#eaf5ee] px-2 py-0.5 text-[12px] font-semibold text-navy">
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
                  <span className="block text-[13px] font-semibold">{n.title}</span>
                  <span className="line-clamp-2 block text-[12.5px] text-muted">{n.body}</span>
                </span>
              </Link>
            </DropdownMenuItem>
          ))}
          {notes && notes.items.length === 0 && (
            <p className="px-3 py-6 text-center text-[13px] text-muted">Nothing yet</p>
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

/** Search button in the top bar: opens the command menu. */
function SearchButton({ onOpen, compact }: { onOpen: () => void; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex h-10 cursor-pointer items-center gap-2.5 rounded-[11px] border border-[#e1e6eb] bg-white px-3 text-[13px] text-muted transition-colors hover:border-[#c9d3dc] hover:text-ink',
        compact ? 'w-full' : 'w-[min(360px,32vw)]',
      )}
    >
      <Search className="size-4 shrink-0" aria-hidden />
      <span className="flex-1 text-left">Search pages…</span>
      <kbd className="hidden rounded-[6px] bg-[#f2f4f7] px-1.5 py-0.5 text-[11px] font-semibold xl:inline">
        Ctrl K
      </kbd>
    </button>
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

/** "Sarah", or "Dr. Ruth" when the name starts with a title. */
function firstName(name: string) {
  const [first = '', second] = name.trim().split(/\s+/);
  return second && TITLE.test(name.trim()) ? `${first} ${second}` : first;
}

/** "Good morning" / "Good afternoon" / "Good evening" by the time in Kampala. */
function greeting() {
  const h = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Kampala' }).format(
      new Date(),
    ),
  );
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Square bordered icon button in the top bar. */
const iconBtn =
  'relative inline-flex size-10 cursor-pointer items-center justify-center rounded-[11px] border border-[#e1e6eb] bg-white text-ink transition-colors hover:border-[#c9d3dc] hover:bg-page hover:text-navy';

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
function ProfileMenu({ name, sub, onLogout }: { name: string; sub: string; onLogout: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="cursor-pointer rounded-full ring-2 ring-[#e6f4ea] transition-shadow hover:ring-[#cfe9d8] focus-visible:ring-4 focus-visible:outline-none">
        <Avatar>
          <AvatarFallback className="bg-navy text-[13px] text-white">{initials(name)}</AvatarFallback>
        </Avatar>
        <span className="sr-only">Account menu for {name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="flex items-center gap-3">
          <Avatar className="size-9">
            <AvatarFallback className="bg-navy text-[12.5px] text-white">{initials(name)}</AvatarFallback>
          </Avatar>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold">{name}</span>
            <span className="block truncate text-[12px] font-normal text-muted">{sub}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/dashboard/settings">
            <Settings aria-hidden /> Account settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/dashboard/notifications">
            <Bell aria-hidden /> Notifications
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/">
            <ExternalLink aria-hidden /> View site
          </Link>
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

/** Page title for the breadcrumb and the greeting banner: the section's name. */
export function useDashSection() {
  const pathname = usePathname();
  const { user } = useAuth();
  return navFor(pathname, user?.role ?? 'LEARNER');
}

/**
 * The box at the top of the sidebar: which section this is and the user's role. When the user can switch to other
 * sections (a school admin who also sells materials), it opens them in a dropdown menu.
 */
function SectionSwitch({
  title,
  role,
  other,
  collapsed,
}: {
  title: string;
  role: string;
  other: { href: string; label: string }[];
  collapsed?: boolean;
}) {
  const mark = (
    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-orange text-on-orange">
      <Building2 className="size-[18px]" aria-hidden />
    </span>
  );
  const text = !collapsed && (
    <span className="min-w-0 flex-1 text-left">
      <span className="block truncate text-[13px] font-bold text-white">{title}</span>
      <span className="block truncate text-[12px] text-white/85">{ROLE_LABEL[role] ?? role}</span>
    </span>
  );
  const box = cn(
    'flex w-full items-center gap-3 rounded-[12px] bg-white/[0.07] p-2.5',
    collapsed && 'justify-center',
  );
  if (!other.length)
    return (
      <div className={box} title={collapsed ? title : undefined}>
        {mark}
        {text}
      </div>
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(box, 'cursor-pointer hover:bg-white/[0.11]')}>
        {mark}
        {text}
        <span className="sr-only">{collapsed ? `${title}: switch section` : 'Switch section'}</span>
        {!collapsed && <ChevronsUpDown className="size-4 shrink-0 text-white/85" aria-hidden />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side={collapsed ? 'right' : 'bottom'} className="w-60">
        <DropdownMenuLabel className="text-[12px] font-semibold text-muted">Switch to</DropdownMenuLabel>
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

const groupHead = 'px-3.5 pt-8 pb-2 text-[14px] font-medium text-white/85';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { dark, toggle } = useDashTheme();
  const { collapsed, toggle: toggleSidebar } = useCollapsed();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const role = user?.role ?? 'LEARNER';
  const portal = pathname.startsWith('/dashboard/school')
    ? 'school'
    : pathname.startsWith('/dashboard/institution')
      ? 'institution'
      : null;
  const { data: leads, reload: reloadLeads } = useApi<{ counts: Record<string, number> }>(
    user && portal ? `/enquiries/inbox/${portal}?status=NEW` : null,
  );
  const sales = useSales(user && portal ? portal : null);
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
  const nav = navFor(pathname, role, leads?.counts.NEW);
  const other = [
    ...switches(role).filter((s) => !pathname.startsWith(s.href)),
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

  const help = (small?: boolean, onNavigate?: () => void) => {
    const rows: [string, typeof Bell, React.ReactNode][] = [
      ['Help & support', LifeBuoy, null],
      ['Log out', LogOut, null],
    ];
    return (
      <ul className="space-y-1">
        {rows.map(([text, Icon]) => {
          const cls = cn(
            navRow,
            'w-full cursor-pointer text-white/90 hover:bg-white/[0.07] hover:text-white',
            small && 'justify-center px-0',
          );
          const inner = (
            <>
              <Icon className="size-5 shrink-0 text-white/85 group-hover:text-white" aria-hidden />
              {!small && text}
            </>
          );
          const el =
            text === 'Log out' ? (
              <button
                type="button"
                onClick={() => void logout()}
                className={cls}
                aria-label={small ? text : undefined}
              >
                {inner}
              </button>
            ) : (
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                onClick={onNavigate}
                className={cls}
                aria-label={small ? text : undefined}
              >
                {inner}
              </a>
            );
          return (
            <li key={text}>
              {small ? (
                <Tooltip>
                  <TooltipTrigger asChild>{el}</TooltipTrigger>
                  <TooltipContent side="right">{text}</TooltipContent>
                </Tooltip>
              ) : (
                el
              )}
            </li>
          );
        })}
      </ul>
    );
  };

  const side = (small: boolean, onNavigate?: () => void, merge?: boolean) => (
    <div className="flex min-h-full flex-col">
      <SectionSwitch title={nav.title} role={role} other={other} collapsed={small} />
      <div className="h-5" aria-hidden />
      <NavList
        items={nav.items}
        pathname={pathname}
        collapsed={small}
        onNavigate={onNavigate}
        merge={merge}
      />
      {small ? <div className="my-5 h-px bg-white/15" aria-hidden /> : <p className={groupHead}>Help</p>}
      {help(small, onNavigate)}
      {user && (
        <div className="mt-auto pt-8">
          <div
            className={cn(
              'flex items-center gap-3 border-t border-white/15 pt-5',
              small ? 'justify-center' : 'px-1',
            )}
          >
            <Avatar className="size-11">
              <AvatarFallback className="bg-orange text-[14px] text-on-orange">
                {initials(user.name)}
              </AvatarFallback>
            </Avatar>
            {!small && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-white">{user.name}</span>
                  <span className="block truncate text-[12.5px] text-white/85">
                    {user.email ?? user.phone}
                  </span>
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
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <TooltipProvider delayDuration={150}>
      <MotionConfig reducedMotion="user">
        <div
          className={cn(
            'dash-shell min-h-dvh bg-[#f6f7f9] transition-[grid-template-columns] duration-300 lg:grid lg:h-dvh lg:overflow-hidden lg:bg-[#0a0a0a]',
            collapsed ? 'lg:grid-cols-[92px_minmax(0,1fr)]' : 'lg:grid-cols-[280px_minmax(0,1fr)]',
            dark && 'dash-dark',
          )}
        >
          <aside
            className={cn(
              'dash-side on-green sticky top-0 hidden h-dvh flex-col pt-7 pb-6 lg:flex',
              collapsed ? 'px-3.5' : 'px-5',
            )}
          >
            {collapsed ? (
              <Link
                href="/"
                className="mx-auto mt-1 mb-8 grid size-11 place-items-center rounded-[12px] bg-white/10 text-[14px] font-bold text-white"
                aria-label="Home"
              >
                <span className="whitespace-nowrap">
                  E<span className="text-[#ffc46e]">L</span>
                </span>
              </Link>
            ) : (
              <Logo className="mt-2 mb-8 block px-3.5 text-[17px]" />
            )}
            {/* Runs to the sidebar's right edge (-mr / pr), so the active pill can meet the white page panel. */}
            <nav
              aria-label="Dashboard"
              className={cn(
                'min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]',
                collapsed ? '-mr-3.5 pr-3.5' : '-mr-5 pr-5',
              )}
            >
              {side(collapsed, undefined, true)}
            </nav>
          </aside>

          {/* The page sits on a white panel with round corners beside the green sidebar (owner's reference,
              2026-12-14); on desktop the panel scrolls on its own. */}
          <div
            ref={panel}
            className="dash-frame relative min-w-0 overflow-x-clip lg:my-3 lg:mr-3 lg:h-[calc(100dvh/0.95-24px)] lg:overflow-y-auto lg:rounded-[32px]"
          >
            <header className="dash-top sticky top-0 z-30 flex min-h-16 items-center gap-2 bg-[#f6f7f9]/85 px-3 py-3 backdrop-blur-md md:gap-3 md:px-8 lg:bg-white/85 lg:px-12 lg:pt-5">
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger className={cn(iconBtn, 'lg:hidden')} aria-label="Open menu">
                  <Menu className="size-[18px]" aria-hidden />
                </SheetTrigger>
                <SheetContent
                  side="left"
                  className="dash-side on-green px-4 pt-4 pb-5 text-white"
                  closeLabel="Close menu"
                >
                  <SheetTitle className="sr-only">Dashboard menu</SheetTitle>
                  <div className="mb-5 pl-2">
                    <Logo />
                  </div>
                  <nav aria-label="Dashboard" className="flex flex-1 flex-col">
                    {side(false, () => setOpen(false))}
                  </nav>
                </SheetContent>
              </Sheet>
              <button
                type="button"
                onClick={toggleSidebar}
                className={cn(iconBtn, 'max-lg:hidden')}
                aria-label={collapsed ? 'Show the full menu' : 'Show only icons in the menu'}
                aria-pressed={collapsed}
                title={collapsed ? 'Expand menu' : 'Collapse menu'}
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-[18px]" aria-hidden />
                ) : (
                  <PanelLeftClose className="size-[18px]" aria-hidden />
                )}
              </button>
              {user && (
                <div className="hidden min-w-0 items-baseline gap-4 xl:flex">
                  <p className="text-[18px] leading-normal font-semibold whitespace-nowrap text-ink 2xl:text-[19px]">
                    {greeting()}, <span className="font-bold">{firstName(user.name)}</span>{' '}
                    <span aria-hidden>👋</span>
                  </p>
                  {portal && leads?.counts.NEW ? (
                    <Link
                      href={`/dashboard/${portal}/enquiries?status=NEW`}
                      className="shrink-0 text-[14px] text-muted hover:underline"
                    >
                      you have{' '}
                      <span className="font-semibold text-[#2a7a4f]">
                        {leads.counts.NEW} new {leads.counts.NEW === 1 ? 'lead' : 'leads'}
                      </span>
                    </Link>
                  ) : null}
                </div>
              )}
              <div className="hidden md:block xl:hidden">
                <SearchButton onOpen={() => setSearching(true)} />
              </div>
              <div className="ml-auto flex items-center gap-2">
                <UpgradeButton sales={sales} />
                <button
                  type="button"
                  onClick={() => setSearching(true)}
                  className={cn(iconBtn, 'max-xl:hidden')}
                  aria-label="Search pages (Ctrl K)"
                  title="Search (Ctrl K)"
                >
                  <Search className="size-[18px]" aria-hidden />
                </button>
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
                {user && (
                  <ProfileMenu
                    name={user.name}
                    sub={user.email ?? user.phone}
                    onLogout={() => void logout()}
                  />
                )}
              </div>
            </header>
            <div className="px-3 pt-3 md:hidden">
              <SearchButton onOpen={() => setSearching(true)} compact />
            </div>
            <DashCommand role={role} open={searching} setOpen={setSearching} />

            <main id="main" className="dash-main max-w-[1600px] px-3 py-5 md:px-8 md:py-6 lg:px-12">
              <PlanAlerts sales={sales} />
              {children}
            </main>
          </div>
        </div>
      </MotionConfig>
    </TooltipProvider>
  );
}
