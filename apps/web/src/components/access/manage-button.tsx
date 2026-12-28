'use client';

import { School } from 'lucide-react';
import dynamic from 'next/dynamic';
import { createContext, useContext, useMemo, useState } from 'react';
import { useAuth, type Me } from '@/components/auth-provider';

export type Manageable = NonNullable<Me['manage']>[number];

// Downloads only when somebody opens it.
const ManageDialog = dynamic(() => import('./manage-dialog').then((m) => m.ManageDialog), { ssr: false });

const ManageContext = createContext<{ list: Manageable[]; open: (id?: string) => void }>({
  list: [],
  open: () => {},
});

/**
 * "Manage my school" (owner, 2026-12-28): the phone number of the person logged in is on a school or institution that
 * the admin added. The pop-up lives here, above the menus, so it stays when a menu closes.
 */
export function ManageProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [picked, setPicked] = useState<{ id?: string } | null>(null);
  const list = user?.manage;
  const value = useMemo(() => ({ list: list ?? [], open: (id?: string) => setPicked({ id }) }), [list]);
  return (
    <ManageContext.Provider value={value}>
      {children}
      {picked && value.list.length > 0 && (
        <ManageDialog list={value.list} first={picked.id} onClose={() => setPicked(null)} />
      )}
    </ManageContext.Provider>
  );
}
export const useManage = () => useContext(ManageContext);

export const manageLabel = (list: Manageable[]) =>
  list.every((l) => l.kind === 'institution') ? 'Manage my institution' : 'Manage my school';

/** Nothing for everybody whose number is not on a listing. */
export function ManageButton({ className, onOpen }: { className?: string; onOpen?: () => void }) {
  const { list, open } = useManage();
  if (!list.length) return null;
  return (
    <button
      type="button"
      onClick={() => {
        onOpen?.();
        open();
      }}
      className={className}
    >
      <School className="size-4" aria-hidden /> {manageLabel(list)}
    </button>
  );
}
