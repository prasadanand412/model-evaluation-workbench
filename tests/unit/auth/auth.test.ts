import { expect, test, vi } from 'vitest';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { createAuthClient } from '../../../src/features/auth/client';
import { subscribeToSession } from '../../../src/features/auth/subscribe';

test('configuration requires an HTTP URL and publishable key', () => {
  expect(createAuthClient(undefined, undefined)).toBeNull();
  expect(createAuthClient('not a URL', 'sb_publishable_test')).toBeNull();
  expect(
    createAuthClient('http://example.com', 'sb_publishable_test'),
  ).toBeNull();
  expect(
    createAuthClient(
      'https://user:password@example.com',
      'sb_publishable_test',
    ),
  ).toBeNull();
  expect(
    createAuthClient('http://localhost:54321', 'sb_publishable_test'),
  ).not.toBeNull();
  expect(
    createAuthClient('http://127.0.0.1:54321', 'sb_publishable_test'),
  ).not.toBeNull();
  expect(
    createAuthClient('https://example.com', 'sb_secret_private'),
  ).toBeNull();
  expect(
    createAuthClient('https://example.com', 'sb_publishable_test'),
  ).not.toBeNull();
});
test('forwards restored, refreshed and signed-out sessions and unsubscribes', () => {
  let callback: ((event: string, session: Session | null) => void) | undefined;
  const unsubscribe = vi.fn();
  const client = {
    auth: {
      onAuthStateChange: (cb: typeof callback) => {
        callback = cb;
        return { data: { subscription: { unsubscribe } } };
      },
    },
  } as unknown as SupabaseClient;
  const received = vi.fn();
  const cleanup = subscribeToSession(client, received);
  const session = { user: { id: 'user' } } as Session;
  callback?.('INITIAL_SESSION', null);
  callback?.('SIGNED_IN', session);
  callback?.('TOKEN_REFRESHED', session);
  callback?.('SIGNED_OUT', null);
  expect(received.mock.calls.map((call) => call[0])).toEqual([
    null,
    session,
    session,
    null,
  ]);
  cleanup();
  callback?.('SIGNED_IN', session);
  expect(received).toHaveBeenCalledTimes(4);
  expect(unsubscribe).toHaveBeenCalledOnce();
});
