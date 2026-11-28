import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from './context';
import { callbackCode, callbackError, clearCallbackParameters } from './client';

type Screen =
  'guest' | 'login' | 'signup' | 'pending' | 'forgot' | 'sent' | 'reset';
type AccountProps = {
  open?: boolean;
  initialScreen?: Screen;
  onClose?: () => void;
  onAuthenticated?: () => void;
  hideTrigger?: boolean;
};
const minimumPasswordLength = 8;

export function Account({
  open,
  initialScreen = 'guest',
  onClose,
  onAuthenticated,
  hideTrigger = false,
}: AccountProps) {
  const {
    loading,
    initialized,
    isConfigured,
    isAuthenticated,
    client,
    isRecovery,
    finishRecovery,
    session,
  } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const inFlight = useRef(false);
  const callbackHandled = useRef(false);
  const [screen, setScreen] = useState<Screen>('guest');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [nextResend, setNextResend] = useState(0);
  const [now, setNow] = useState(Date.now());
  const remaining = Math.max(0, Math.ceil((nextResend - now) / 1000));
  useEffect(() => {
    if (!remaining) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [remaining]);
  useEffect(() => {
    if (!initialized || callbackHandled.current) return;
    callbackHandled.current = true;
    const unhandledCode =
      callbackCode && new URLSearchParams(window.location.search).has('code');
    if (callbackError || unhandledCode) {
      clearCallbackParameters();
      setScreen('guest');
      setMessage(
        'The authentication link is invalid or expired. Please try again.',
      );
      if (dialog.current && !dialog.current.open) dialog.current.showModal();
    }
  }, [initialized]);
  useEffect(() => {
    if (isRecovery && session) {
      setScreen('reset');
      setMessage('');
      if (dialog.current && !dialog.current.open) dialog.current.showModal();
    }
  }, [isRecovery, session]);
  useEffect(() => {
    if (open === undefined || !dialog.current) return;
    if (open) {
      setScreen(initialScreen);
      setMessage('');
      if (!dialog.current.open) dialog.current.showModal();
    } else if (dialog.current.open) {
      dialog.current.close();
    }
  }, [open, initialScreen]);
  useEffect(() => {
    if (open && !loading && isAuthenticated) onAuthenticated?.();
  }, [open, loading, isAuthenticated, onAuthenticated]);

  function navigate(next: Screen) {
    setMessage('');
    setScreen(next);
  }

  async function perform(operation: () => Promise<void>) {
    if (inFlight.current || !client) return;
    inFlight.current = true;
    setBusy(true);
    setMessage('');
    try {
      await operation();
    } catch {
      setMessage('Unable to complete the request. Please try again.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || inFlight.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const address = String(values.get('email') ?? '').trim();
    const password = String(values.get('password') ?? '');
    const confirm = String(values.get('confirm') ?? '');
    if (
      ['login', 'signup', 'forgot'].includes(screen) &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)
    ) {
      setMessage('Enter a valid email address.');
      return;
    }
    if (
      (screen === 'signup' || screen === 'reset') &&
      password.length < minimumPasswordLength
    ) {
      setMessage('Password must be at least 8 characters.');
      return;
    }
    if ((screen === 'signup' || screen === 'reset') && password !== confirm) {
      setMessage('Passwords do not match.');
      return;
    }
    if (screen === 'reset' && (!isRecovery || !session)) {
      setMessage(
        'The recovery session is invalid or expired. Request a new recovery email.',
      );
      return;
    }
    const redirectTo = new URL(import.meta.env.BASE_URL, window.location.origin)
      .href;
    await perform(async () => {
      if (screen === 'signup') {
        const { data, error } = await client.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        form.reset();
        if (!data.session) {
          setEmail(address);
          setNow(Date.now());
          setNextResend(Date.now() + 60000);
          setScreen('pending');
        }
      } else if (screen === 'login') {
        const { error } = await client.auth.signInWithPassword({
          email: address,
          password,
        });
        if (error) throw error;
        form.reset();
        onAuthenticated?.();
      } else if (screen === 'forgot') {
        const { error } = await client.auth.resetPasswordForEmail(address, {
          redirectTo,
        });
        if (error) throw error;
        setEmail(address);
        setScreen('sent');
      } else if (screen === 'reset') {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        form.reset();
        finishRecovery();
        setScreen('guest');
        setMessage('Password updated.');
      }
    });
  }

  async function resend() {
    if (!client || remaining || inFlight.current) return;
    setNow(Date.now());
    setNextResend(Date.now() + 60000);
    await perform(async () => {
      const redirectTo = new URL(
        import.meta.env.BASE_URL,
        window.location.origin,
      ).href;
      const { error } = await client.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: redirectTo },
      });
      if (error) throw error;
      setNow(Date.now());
      setNextResend(Date.now() + 60000);
      setMessage('If confirmation is needed, an email will be sent.');
    });
  }

  async function googleSignIn() {
    if (!client) return;
    await perform(async () => {
      const redirectTo = new URL(
        import.meta.env.BASE_URL,
        window.location.origin,
      ).href;
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      if (error) throw error;
    });
  }

  async function logout() {
    if (!client) return;
    await perform(async () => {
      const { error } = await client.auth.signOut();
      if (error) throw error;
      finishRecovery();
      setScreen('guest');
    });
  }

  const showForm =
    !loading &&
    isConfigured &&
    (!isAuthenticated || (screen === 'reset' && isRecovery)) &&
    ['login', 'signup', 'forgot', 'reset'].includes(screen);
  return (
    <>
      {!hideTrigger && (
        <button
          type="button"
          className="button secondary"
          onClick={() => dialog.current?.showModal()}
        >
          Account
        </button>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="account-title"
        className="account-dialog"
        onClose={() => {
          dialog.current
            ?.querySelectorAll('form')
            .forEach((form) => form.reset());
          setMessage('');
          if (screen !== 'reset') setScreen('guest');
          onClose?.();
        }}
      >
        <h2 id="account-title">Account</h2>
        {loading ? (
          <p role="status">Checking your session...</p>
        ) : !isConfigured ? (
          <p>
            Authentication is not configured. You can continue using the
            workbench as a guest.
          </p>
        ) : (
          <>
            {isAuthenticated && !(screen === 'reset' && isRecovery) ? (
              <>
                <p role="status">Signed in</p>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => void logout()}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                {['guest', 'login', 'signup'].includes(screen) && (
                  <>
                    <p>
                      Google sign-in opens another page. Current workbench data
                      will be cleared.
                    </p>
                    <button
                      type="button"
                      className="button secondary"
                      disabled={busy}
                      onClick={() => void googleSignIn()}
                    >
                      {busy
                        ? 'Connecting to Google...'
                        : 'Continue with Google'}
                    </button>{' '}
                  </>
                )}
                {screen === 'guest' && (
                  <>
                    <p>Guest mode is available.</p>
                    <button
                      className="button secondary"
                      onClick={() => navigate('login')}
                    >
                      Continue with email / Sign in
                    </button>{' '}
                    <button
                      className="button secondary"
                      onClick={() => navigate('signup')}
                    >
                      Create account
                    </button>
                  </>
                )}
                {screen === 'pending' && (
                  <>
                    <p>
                      Check {email} for a confirmation email if confirmation is
                      required.
                    </p>
                    <button
                      className="button secondary"
                      disabled={busy || remaining > 0}
                      onClick={() => void resend()}
                    >
                      {remaining
                        ? `Resend in ${remaining}s`
                        : 'Resend confirmation'}
                    </button>{' '}
                    <button
                      className="button secondary"
                      onClick={() => navigate('login')}
                    >
                      Back to sign in
                    </button>
                  </>
                )}
                {screen === 'sent' && (
                  <>
                    <p>
                      If an account exists for {email}, a recovery email will be
                      sent.
                    </p>
                    <button
                      className="button secondary"
                      onClick={() => navigate('login')}
                    >
                      Back to sign in
                    </button>
                  </>
                )}
                {showForm && (
                  <form onSubmit={(event) => void submit(event)} noValidate>
                    <h3>
                      {screen === 'login'
                        ? 'Sign in'
                        : screen === 'signup'
                          ? 'Create account'
                          : screen === 'forgot'
                            ? 'Recover password'
                            : 'Set new password'}
                    </h3>
                    {screen !== 'reset' && (
                      <label>
                        Email
                        <input
                          name="email"
                          type="email"
                          autoComplete="email"
                          required
                        />
                      </label>
                    )}
                    {screen !== 'forgot' && (
                      <label>
                        Password
                        <input
                          name="password"
                          type="password"
                          autoComplete={
                            screen === 'login'
                              ? 'current-password'
                              : 'new-password'
                          }
                          required
                        />
                      </label>
                    )}
                    {(screen === 'signup' || screen === 'reset') && (
                      <label>
                        Confirm password
                        <input
                          name="confirm"
                          type="password"
                          autoComplete="new-password"
                          required
                        />
                      </label>
                    )}
                    <button className="button primary" disabled={busy}>
                      {busy
                        ? 'Please wait...'
                        : screen === 'login'
                          ? 'Sign in'
                          : screen === 'signup'
                            ? 'Create account'
                            : screen === 'forgot'
                              ? 'Send recovery email'
                              : 'Update password'}
                    </button>
                    {screen === 'login' && (
                      <>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => navigate('forgot')}
                        >
                          Forgot password?
                        </button>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => navigate('signup')}
                        >
                          Create account
                        </button>
                      </>
                    )}
                    {screen === 'signup' && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => navigate('login')}
                      >
                        Back to sign in
                      </button>
                    )}
                  </form>
                )}
              </>
            )}
          </>
        )}
        {message && <p role="status">{message}</p>}
        <form method="dialog">
          <button className="button secondary">Close</button>
        </form>
      </dialog>
    </>
  );
}
