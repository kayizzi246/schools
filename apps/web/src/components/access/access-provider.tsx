'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { api } from '@/lib/api';
import dynamic from 'next/dynamic';

// The pop-up's code (phone, SMS, plans, payment) downloads only when someone opens it, not on every page.
const PassDialog = dynamic(() => import('./pass-dialog').then((m) => m.PassDialog), { ssr: false });

export interface PassPayment {
  id: string;
  merchantRef: string;
  name: string;
  totalUGX: number;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED';
  method: string | null;
  createdAt: string;
  paidAt: string | null;
  startsAt: string | null;
  endsAt: string | null;
  retryUrl: string | null;
}
export interface PassInfo {
  unlocked: boolean;
  active: { plan: 'DAY' | 'WEEK' | 'MONTH'; name: string; endsAt: string } | null;
  accessUntil: string | null;
  payments: PassPayment[];
}

interface AccessState {
  /** False while the pass is switched off on the server: everything is open and there is no pop-up. */
  passRequired: boolean;
  /** False until we know whether this visitor has a pass. */
  ready: boolean;
  unlocked: boolean;
  info: PassInfo | null;
  refresh: () => Promise<PassInfo | null>;
  /** Runs `then` at once with a pass; otherwise opens the pop-up (phone → code → pass → Pesapal) first. */
  requirePass: (then: () => void) => void;
  /** The small "My pass" pop-up: pass status and payments. */
  openMyPass: () => void;
}

const AccessContext = createContext<AccessState>({
  passRequired: true,
  ready: false,
  unlocked: false,
  info: null,
  refresh: async () => null,
  requirePass: (then) => then(),
  openMyPass: () => {},
});

/**
 * Parent / student passes. Institution and programme profiles, their Compare and bursary details open only with a
 * pass; schools are free. One pop-up does everything: phone number, SMS code, choose a pass, pay with Pesapal inside the pop-up.
 */
export function AccessProvider({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [info, setInfo] = useState<PassInfo | null>(null);
  const [ready, setReady] = useState(false);
  const [dialog, setDialog] = useState<'gate' | 'mine' | null>(null);
  const after = useRef<(() => void) | null>(null);
  const [passRequired, setPassRequired] = useState(true);
  const [configReady, setConfigReady] = useState(false);

  useEffect(() => {
    api<{ pass?: boolean }>('/auth/providers')
      .then((r) => setPassRequired(r.pass !== false))
      .catch(() => undefined)
      .finally(() => setConfigReady(true));
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await api<PassInfo>('/access/me');
      setInfo(r);
      return r;
    } catch {
      setInfo(null);
      return null;
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (loading) return;
    if (user) void refresh();
    else {
      setInfo(null);
      setReady(true);
    }
  }, [user, loading, refresh]);

  const unlocked = !passRequired || Boolean(info?.unlocked);

  const requirePass = useCallback(
    (then: () => void) => {
      if (unlocked) return then();
      if (!configReady) {
        // Not sure yet whether passes are on: ask once, then go on or open the pop-up.
        void api<{ pass?: boolean }>('/auth/providers')
          .then((r) => {
            setPassRequired(r.pass !== false);
            if (r.pass === false) then();
            else {
              after.current = then;
              setDialog('gate');
            }
          })
          .catch(() => then());
        return;
      }
      const gate = () => {
        after.current = then;
        setDialog('gate');
      };
      // A tap before the pass status has loaded (or while signing in): ask first, so someone with a pass, or
      // staff, never sees the pay pop-up by mistake.
      if (loading || (user && !ready) || (user && !info)) {
        void refresh().then((r) => (r?.unlocked ? then() : gate()));
        return;
      }
      gate();
    },
    [unlocked, configReady, loading, user, ready, info, refresh],
  );
  const openMyPass = useCallback(() => {
    after.current = null;
    setDialog('mine');
  }, []);

  const value = useMemo(
    () => ({
      passRequired,
      ready: ready && configReady,
      unlocked,
      info,
      refresh,
      requirePass,
      openMyPass,
    }),
    [passRequired, ready, configReady, unlocked, info, refresh, requirePass, openMyPass],
  );

  return (
    <AccessContext.Provider value={value}>
      {children}
      {dialog !== null && (
        <PassDialog
          mode={dialog}
          onClose={() => {
            after.current = null;
            setDialog(null);
          }}
          onUnlocked={() => {
            const then = after.current;
            after.current = null;
            setDialog(null);
            then?.();
          }}
        />
      )}
    </AccessContext.Provider>
  );
}

export const useAccess = () => useContext(AccessContext);
