import { createClient } from '@supabase/supabase-js';

export function createAuthClient(
  url: string | undefined,
  key: string | undefined,
) {
  if (!url || !key || !key.startsWith('sb_publishable_')) return null;
  try {
    const parsed = new URL(url);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(
      parsed.hostname,
    );
    if (
      parsed.username ||
      parsed.password ||
      (parsed.protocol !== 'https:' &&
        !(parsed.protocol === 'http:' && loopback))
    )
      return null;
    return createClient(url, key, {
      auth: { flowType: 'pkce', detectSessionInUrl: true },
    });
  } catch {
    return null;
  }
}

export const callbackError =
  typeof window !== 'undefined' &&
  [window.location.search, window.location.hash.slice(1)].some((part) => {
    const params = new URLSearchParams(part);
    return ['error', 'error_code', 'error_description', 'access_token'].some(
      (name) => params.has(name),
    );
  });

export const callbackCode =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).has('code');

export function clearCallbackParameters() {
  const url = new URL(window.location.href);
  for (const name of [
    'code',
    'sb_flow_id',
    'error',
    'error_code',
    'error_description',
    'access_token',
    'refresh_token',
    'provider_token',
    'provider_refresh_token',
  ]) {
    url.searchParams.delete(name);
  }
  const hash = new URLSearchParams(url.hash.slice(1));
  for (const name of [
    'error',
    'error_code',
    'error_description',
    'access_token',
    'refresh_token',
    'provider_token',
    'provider_refresh_token',
    'expires_in',
    'expires_at',
    'token_type',
    'type',
  ])
    hash.delete(name);
  url.hash = hash.toString();
  window.history.replaceState(window.history.state, '', url.toString());
}

export const supabase = createAuthClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);
