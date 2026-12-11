'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } from '@/config/password-policy';
import { apiJson } from '../api-client';
import PasswordInput from '@/components/ui/PasswordInput';
import AdminNotice from './AdminNotice';
import { useActionConfirmation } from './ActionConfirmation';

export default function SecuritySettings({
  email,
  mustChangePassword = false,
}: {
  email: string;
  /** Signed in with a temporary password: only the password form is available until it is replaced. */
  mustChangePassword?: boolean;
}) {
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
    <div className={`mx-auto w-full ${mustChangePassword ? 'max-w-xl' : 'max-w-5xl'}`}>
      {confirmation}
      <div className={`mb-7 ${mustChangePassword ? 'text-center' : ''}`}>
        <h1 className="font-display text-3xl text-ctiks-maroon">Account security</h1>
        <p className="mt-2 text-sm text-stone-600">
          {mustChangePassword
            ? 'You signed in with a temporary password. Choose your own password to continue.'
            : 'Change the email you sign in with, or your password.'}
        </p>
      </div>
      <AdminNotice
        message={error || message}
        error={Boolean(error)}
        onDismiss={() => {
          setError('');
          setMessage('');
        }}
      />
      <div className={`grid gap-6 ${mustChangePassword ? '' : 'lg:grid-cols-2'}`}>
        {!mustChangePassword && (
          <section className="admin-panel flex flex-col">
            <CardHeading
              icon="mail"
              title="Change email"
              description="Sign in with a different email address."
              note="Your password stays the same."
            />
            <form onSubmit={changeEmail} className="flex flex-1 flex-col gap-4">
              {/* Browser extensions can add fdprocessedid to these controls before hydration. */}
              <label className="admin-label">
                <span>Current email</span>
                {/* Marked as the account's username so password managers fill it here, not in "New email". */}
                <input
                  suppressHydrationWarning
                  readOnly
                  value={email}
                  type="email"
                  name="username"
                  autoComplete="username"
                  aria-readonly="true"
                  className="w-full cursor-default rounded-lg border border-dashed border-[#dec7a7] bg-[#f7eddf] px-3 py-2.5 text-sm font-medium text-stone-800 focus:outline-none"
                />
              </label>
              <label className="admin-label">
                <span>New email</span>
                <input
                  suppressHydrationWarning
                  className="admin-input"
                  type="email"
                  name="newEmail"
                  autoComplete="off"
                  placeholder="name@example.com"
                  required
                  maxLength={254}
                />
              </label>
              <PasswordInput
                label="Your password, to confirm it’s you"
                suppressHydrationWarning
                name="currentPassword"
                autoComplete="current-password"
                required
                maxLength={MAX_PASSWORD_LENGTH}
              />
              <button suppressHydrationWarning className="admin-primary mt-auto self-start" disabled={busy}>
                {busy ? 'Please wait…' : 'Change email'}
              </button>
            </form>
          </section>
        )}
        <section className="admin-panel flex flex-col">
          <CardHeading
            icon="key"
            title="Change password"
            description={`Choose a new password with at least ${MIN_PASSWORD_LENGTH} characters.`}
            note="Your login email stays the same."
          />
          <form onSubmit={changePassword} className="flex flex-1 flex-col gap-4">
            <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
            <PasswordInput
              label={mustChangePassword ? 'Temporary password' : 'Current password'}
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
            <button suppressHydrationWarning className="admin-primary mt-auto self-start" disabled={busy}>
              {busy ? 'Please wait…' : 'Change password'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

// Icon paths: Lucide "mail", "key-round" and "info" (ISC licence, lucide.dev).
function CardHeading({
  icon,
  title,
  description,
  note,
}: {
  icon: 'mail' | 'key';
  title: string;
  description: string;
  note: string;
}) {
  return (
    <div className="mb-6 flex items-start gap-4 border-b border-[#eadbc4] pb-5">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ctiks-red text-white shadow-sm ring-4 ring-[#fbeede]">
        <svg
          aria-hidden="true"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {icon === 'mail' ? (
            <>
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </>
          ) : (
            <>
              <path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" />
              <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
            </>
          )}
        </svg>
      </span>
      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-stone-600">{description}</p>
        <p className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#ecd7b8] bg-[#fdf3e3] px-3 py-1.5 text-sm font-medium text-[#7a4a1e]">
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
          </svg>
          <span>
            <span className="sr-only">Note: </span>
            {note}
          </span>
        </p>
      </div>
    </div>
  );
}
