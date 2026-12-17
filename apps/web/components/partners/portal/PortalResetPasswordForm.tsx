'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MIN_PASSWORD_LENGTH } from '@autoroom/api/client';
import { useMessages } from '@/components/shared/LocaleProvider';
import { anonymousClient, ApiError } from '@/lib/portal/api';
import { PasswordInput } from '@/components/partners/portal/PasswordInput';
import { LABEL_CLASSES, SUBMIT_CLASSES } from '@/components/partners/portal/fields';

/** `/partners/portal/reset-password?token=…` — where the emailed link lands. */
export function PortalResetPasswordForm({ token }: { token: string }) {
  const t = useMessages().partners.portal.resetPassword;

  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(t.tooShort.replace('{min}', String(MIN_PASSWORD_LENGTH)));
      return;
    }
    setSubmitting(true);
    try {
      await anonymousClient.auth.reset({ token, password });
      setDone(true);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      setError(status === 400 ? t.invalidLink : status === 429 ? t.tooMany : t.failed);
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-[480px] items-center px-4 py-32 sm:px-6">
      <div className="w-full rounded-[48px] bg-white p-8 shadow-card sm:p-12">
        <h1 className="type-h2 text-ink">{t.heading}</h1>
        {done || !token ? (
          <p role="status" className="mt-4 text-body text-neutral-700">
            {done ? t.done : t.invalidLink}
          </p>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-8 flex flex-col gap-6">
            <div>
              <label htmlFor="portal-reset-password" className={LABEL_CLASSES}>
                {t.passwordLabel}
              </label>
              <PasswordInput
                id="portal-reset-password"
                name="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-small text-accent">
                {error}
              </p>
            )}
            <button type="submit" disabled={submitting} className={SUBMIT_CLASSES}>
              {submitting ? t.submitting : t.submit}
            </button>
          </form>
        )}
        <p className="mt-6 flex justify-center gap-6 text-small">
          {!done && (
            <Link
              href="/partners/portal/forgot-password"
              className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-2"
            >
              {t.newLink}
            </Link>
          )}
          <Link
            href="/partners/portal"
            className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-2"
          >
            {t.back}
          </Link>
        </p>
      </div>
    </div>
  );
}
