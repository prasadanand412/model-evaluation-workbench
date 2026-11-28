import type {
  AuthChangeEvent,
  Session,
  SupabaseClient,
} from '@supabase/supabase-js';

export function subscribeToSession(
  client: SupabaseClient,
  onSession: (session: Session | null, event: AuthChangeEvent) => void,
): () => void {
  let active = true;
  const { data } = client.auth.onAuthStateChange((event, session) => {
    if (active) onSession(session, event);
  });
  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}
