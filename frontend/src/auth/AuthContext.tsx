import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as api from '@/lib/api';
import type { Profile, Session } from '@/lib/types';

interface AuthValue {
  user: Profile | null;
  status: 'loading' | 'authed' | 'anon';
  signIn: (email: string, password: string) => Promise<Profile>;
  signOut: () => Promise<void>;
  /** For flows that return a session themselves (accept-invite). */
  adopt: (s: Session) => void;
}

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<Profile | null>(null);
  const [status, setStatus] = useState<AuthValue['status']>('loading');

  const clear = useCallback(() => {
    api.setAccessToken(null);
    setUser(null);
    setStatus('anon');
    qc.clear();
  }, [qc]);

  useEffect(() => {
    api.setSessionExpiredHandler(clear);
    let cancelled = false;
    // Resume the session from the httpOnly refresh cookie (the access token is memory-only).
    api.refreshSession().then((s) => {
      if (cancelled) return;
      if (s) {
        setUser(s.user);
        setStatus('authed');
      } else {
        setStatus('anon');
      }
    });
    return () => {
      cancelled = true;
      api.setSessionExpiredHandler(null);
    };
  }, [clear]);

  const signIn = useCallback(async (email: string, password: string) => {
    const s = await api.login(email, password);
    qc.clear();
    setUser(s.user);
    setStatus('authed');
    return s.user;
  }, [qc]);

  const signOut = useCallback(async () => {
    await api.logout();
    clear();
  }, [clear]);

  const adopt = useCallback((s: Session) => {
    api.setAccessToken(s.accessToken);
    qc.clear();
    setUser(s.user);
    setStatus('authed');
  }, [qc]);

  const value = useMemo(() => ({ user, status, signIn, signOut, adopt }), [user, status, signIn, signOut, adopt]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>');
  return v;
}

/** The signed-in user; only call inside routes guarded by <RequireAuth>. */
export function useUser(): Profile {
  const { user } = useAuth();
  if (!user) throw new Error('No signed-in user');
  return user;
}
