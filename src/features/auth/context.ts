import { createContext, useContext } from 'react';
import type { Session, User, SupabaseClient } from '@supabase/supabase-js';

export interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  initialized: boolean;
  isAuthenticated: boolean;
  isConfigured: boolean;
  client: SupabaseClient | null;
  isRecovery: boolean;
  finishRecovery: () => void;
}
export const AuthContext = createContext<AuthState | null>(null);
export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth requires AuthProvider');
  return value;
}
