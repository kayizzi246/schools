'use client';

import type { Role } from '@edu/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { plansAgain } from '@/lib/plans-first';
import { api } from '@/lib/api';

export interface Me {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: Role;
  isPhoneVerified: boolean;
  districtId: string | null;
  memberships: {
    id: string;
    role: 'OWNER' | 'STAFF';
    school: { id: string; name: string; slug: string; status: string } | null;
    institution: { id: string; name: string; slug: string; status: string } | null;
  }[];
  /** Listings with this person's phone number on them, which they do not manage yet ("Manage my school"). */
  manage?: { kind: 'school' | 'institution'; id: string; name: string; slug: string; district: string }[];
  providerProfile: { id: string; type: string; displayName: string; balanceUGX: number } | null;
}

interface AuthState {
  user: Me | null;
  loading: boolean;
  reload: () => Promise<Me | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  user: null,
  loading: true,
  reload: async () => null,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const me = await api<Me>('/me');
      setUser(me);
      return me;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setUser(null);
    plansAgain();
    window.location.href = '/';
  }, []);

  useEffect(() => {
    // Visitors who never logged in here have no sp_in marker (set by the API with the login cookies): skip the
    // /me + /auth/refresh round trips. Dashboards always check (the middleware has already let them in).
    if (document.cookie.includes('sp_in=') || window.location.pathname.startsWith('/dashboard'))
      void reload();
    else setLoading(false);
  }, [reload]);

  const value = useMemo(() => ({ user, loading, reload, logout }), [user, loading, reload, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
