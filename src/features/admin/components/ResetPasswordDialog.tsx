import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import PasswordInput from '@/components/ui/PasswordInput';
import { MAX_PASSWORD_LENGTH } from '@/config/password-policy';
import { apiJson } from '../api-client';
import type { FacultyRecord, TemporaryLogin } from '../types';
import ConfirmationHeading from './ConfirmationHeading';

export default function ResetPasswordDialog({
  profile,
  onClose,
  onReset,
}: {
  profile: FacultyRecord;
  onClose: () => void;
  onReset: (credentials: TemporaryLogin) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentPassword = new FormData(event.currentTarget).get('currentPassword');
    setBusy(true);
    setError('');
    try {
      const { credentials } = await apiJson<{ credentials: TemporaryLogin }>(
        `/api/admin/faculty/${profile.id}/password-reset`,
        { method: 'POST', body: JSON.stringify({ currentPassword }) },
      );
      onReset(credentials);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to reset this password.');
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-busy={busy}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 text-stone-900 shadow-2xl backdrop:bg-stone-900/60 sm:p-8"
    >
      <ConfirmationHeading id={titleId}>Reset password?</ConfirmationHeading>
      <p className="mt-3 text-xl font-semibold [overflow-wrap:anywhere]">{profile.name}</p>
      <p id={descriptionId} className="mt-4 text-base leading-7 text-stone-700 [overflow-wrap:anywhere]">
        This creates a temporary password for {profile.loginEmail}. Their old password stops working and they
        are signed out everywhere. They must choose a new password when they sign in.
      </p>
      <form onSubmit={submit} className="mt-6">
        <PasswordInput
          label="Your administrator password"
          name="currentPassword"
          autoComplete="current-password"
          autoFocus
          required
          maxLength={MAX_PASSWORD_LENGTH}
          disabled={busy}
        />
        {error && (
          <p role="alert" className="admin-error mt-5">
            {error}
          </p>
        )}
        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            className="admin-secondary"
            disabled={busy}
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button className="admin-primary" disabled={busy}>
            {busy ? 'Resetting…' : 'Reset password'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
