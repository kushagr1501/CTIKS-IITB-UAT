'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } from '@/config/password-policy';
import { apiJson } from '../api-client';
import PasswordInput from '@/components/ui/PasswordInput';
import AdminNotice from './AdminNotice';
import { useActionConfirmation } from './ActionConfirmation';

export default function SecuritySettings({ email }: { email: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const { confirm, confirmation } = useActionConfirmation();

  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const newEmail = String(form.get('newEmail') ?? '').trim();
    if (newEmail.toLowerCase() === email.toLowerCase()) {
      setMessage('');
      setError('That is already your login email.');
      return;
    }
    if (
      !(await confirm({
        title: 'Change your login email?',
        description: `You will sign in with ${newEmail} from now on. Your password stays the same, and your other signed-in sessions will end.`,
        label: 'Change email',
      }))
    )
      return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await apiJson<{ email: string }>('/api/account/email', {
        method: 'POST',
        body: JSON.stringify({ newEmail, currentPassword: form.get('currentPassword') }),
      });
      element.reset();
      setMessage(`Your login email is now ${result.email}. Use it the next time you sign in.`);
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to change the login email.');
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    if (form.get('newPassword') !== form.get('confirmPassword')) {
      setMessage('');
      setError('The new passwords do not match.');
      return;
    }
    if (
      !(await confirm({
        title: 'Change your password?',
        description: 'Your other signed-in sessions will end after this change.',
        label: 'Change password',
      }))
    )
      return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiJson('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: form.get('currentPassword'),
          newPassword: form.get('newPassword'),
          revokeOtherSessions: true,
        }),
      });
      element.reset();
      setMessage('Your password was changed. Other sessions have been revoked.');
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to change the password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      {confirmation}
      <h1 className="font-display text-3xl text-ctiks-maroon">Account security</h1>
      <p className="mb-7 mt-2 text-sm text-stone-600">Change the email you sign in with, or your password.</p>
      <AdminNotice
        message={error || message}
        error={Boolean(error)}
        onDismiss={() => {
          setError('');
          setMessage('');
        }}
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="admin-panel">
          <h2 className="text-xl font-semibold">Login email</h2>
          <p className="mb-6 mt-2 text-sm leading-6 text-stone-600">
            You currently sign in with <span className="font-medium text-stone-900 [overflow-wrap:anywhere]">{email}</span>.
            Your password stays the same when you change it.
          </p>
          <form onSubmit={changeEmail} className="space-y-4">
            {/* Browser extensions can add fdprocessedid to these controls before hydration. */}
            <label className="admin-label">
              <span>New email</span>
              <input
                suppressHydrationWarning
                className="admin-input"
                type="email"
                name="newEmail"
                autoComplete="off"
                required
                maxLength={254}
              />
            </label>
            <PasswordInput
              label="Current password"
              suppressHydrationWarning
              name="currentPassword"
              autoComplete="current-password"
              required
              maxLength={MAX_PASSWORD_LENGTH}
            />
            <button suppressHydrationWarning className="admin-primary" disabled={busy}>
              {busy ? 'Please wait…' : 'Update email'}
            </button>
          </form>
        </section>
        <section className="admin-panel">
          <h2 className="text-xl font-semibold">Password</h2>
          <p className="mb-6 mt-2 text-sm leading-6 text-stone-600">
            Use a unique password with at least {MIN_PASSWORD_LENGTH} characters.
          </p>
          <form onSubmit={changePassword} className="space-y-4">
            <PasswordInput
              label="Current password"
              suppressHydrationWarning
              name="currentPassword"
              autoComplete="current-password"
              required
              maxLength={MAX_PASSWORD_LENGTH}
            />
            <PasswordInput
              label="New password"
              suppressHydrationWarning
              name="newPassword"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              maxLength={MAX_PASSWORD_LENGTH}
            />
            <PasswordInput
              label="Confirm new password"
              suppressHydrationWarning
              name="confirmPassword"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              maxLength={MAX_PASSWORD_LENGTH}
            />
            <button suppressHydrationWarning className="admin-primary" disabled={busy}>
              {busy ? 'Please wait…' : 'Update password'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
