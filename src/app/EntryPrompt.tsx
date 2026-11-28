import { useEffect, useRef } from 'react';

type EntryPromptProps = {
  open: boolean;
  mode: 'single' | 'comparison';
  onGuest: () => void;
  onSignIn: () => void;
  onSignUp: () => void;
  onClose: () => void;
};

export function EntryPrompt({
  open,
  mode,
  onGuest,
  onSignIn,
  onSignUp,
  onClose,
}: EntryPromptProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="entry-dialog"
      aria-labelledby="entry-title"
      onCancel={onClose}
    >
      <div className="entry-mark" aria-hidden="true">
        █▓▒░
      </div>
      <p className="entry-eyebrow">
        {mode === 'comparison' ? '02 / THE COMPARISON' : '01 / THE THRESHOLD'}
      </p>
      <h2 id="entry-title">
        How do you want in<span>?</span>
      </h2>
      <p className="entry-copy">
        Pick a door. Guest mode needs nothing — your files stay on this device.
        An account keeps the session tied to you.
      </p>

      <div className="entry-choices">
        <button
          type="button"
          className="entry-choice entry-choice-primary"
          aria-label="Continue as guest"
          onClick={onGuest}
        >
          <span className="entry-choice-number">01</span>
          <span className="entry-choice-body">
            <strong>Continue as guest</strong>
            <small>Nothing to set up. Just open the workbench.</small>
          </span>
          <span className="entry-choice-arrow" aria-hidden="true">
            →
          </span>
        </button>
        <button
          type="button"
          className="entry-choice"
          aria-label="Sign in"
          onClick={onSignIn}
        >
          <span className="entry-choice-number">02</span>
          <span className="entry-choice-body">
            <strong>Sign in</strong>
            <small>Use your existing account.</small>
          </span>
          <span className="entry-choice-arrow" aria-hidden="true">
            ↗
          </span>
        </button>
        <button
          type="button"
          className="entry-choice"
          aria-label="Create account"
          onClick={onSignUp}
        >
          <span className="entry-choice-number">03</span>
          <span className="entry-choice-body">
            <strong>Create account</strong>
            <small>Register with your email address.</small>
          </span>
          <span className="entry-choice-arrow" aria-hidden="true">
            +
          </span>
        </button>
      </div>

      <p className="entry-note">
        NO ACCOUNT REQUIRED <span>·</span> LOCAL BY DEFAULT
      </p>
      <div>
        <button type="button" onClick={onClose} className="entry-close" aria-label="Close">
          ×
        </button>
      </div>
    </dialog>
  );
}
