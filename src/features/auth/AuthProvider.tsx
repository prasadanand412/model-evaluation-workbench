import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './client';
import { AuthContext } from './context';
import { subscribeToSession } from './subscribe';

export function AuthProvider({
  children,
  client = supabase,
}: {
  children: ReactNode;
  client?: SupabaseClient | null;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [isRecovery, setRecovery] = useState(false);
  const finishRecovery = useCallback(() => setRecovery(false), []);
  const [loading, setLoading] = useState(client !== null);
  const [initialized, setInitialized] = useState(client === null);
  useEffect(() => {
    if (!client) return;
    return subscribeToSession(client, (next, event) => {
      if (event === 'INITIAL_SESSION') setInitialized(true);
      if (event === 'PASSWORD_RECOVERY' && next) setRecovery(true);
      if (event === 'SIGNED_OUT' || !next) setRecovery(false);
      setSession(next);
      setLoading(false);
    });
  }, [client]);
  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      initialized,
      isAuthenticated: session !== null,
      isConfigured: client !== null,
      client,
      isRecovery,
      finishRecovery,
    }),
    [session, loading, initialized, client, isRecovery, finishRecovery],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
