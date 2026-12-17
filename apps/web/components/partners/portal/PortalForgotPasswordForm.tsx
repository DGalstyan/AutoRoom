'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMessages } from '@/components/shared/LocaleProvider';
import { anonymousClient, ApiError } from '@/lib/portal/api';
import { FIELD_CLASSES, LABEL_CLASSES, SUBMIT_CLASSES } from '@/components/partners/portal/fields';

/** `/partners/portal/forgot-password` — asks the API to email a reset link. */
export function PortalForgotPasswordForm() {
  const t = useMessages().partners.portal.forgotPassword;

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await anonymousClient.auth.forgot({ email: email.trim() });
      setSent(true);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      setError(status === 400 ? t.invalidEmail : status === 429 ? t.tooMany : t.failed);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-[480px] items-center px-4 py-32 sm:px-6">
      <div className="w-full rounded-[48px] bg-white p-8 shadow-card sm:p-12">
        <h1 className="type-h2 text-ink">{t.heading}</h1>
        {sent ? (
          <p role="status" className="mt-4 text-body text-neutral-700">
            {t.sent}
          </p>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <p className="mt-2 text-body text-neutral-700">{t.text}</p>
            <div className="mt-8 flex flex-col gap-6">
              <div>
                <label htmlFor="portal-forgot-email" className={LABEL_CLASSES}>
                  {t.emailLabel}
                </label>
                <input
                  id="portal-forgot-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={FIELD_CLASSES}
                />
              </div>
              {error && (
                <p role="alert" className="text-small text-accent">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting || !email.trim()}
                className={SUBMIT_CLASSES}
              >
                {submitting ? t.submitting : t.submit}
              </button>
            </div>
          </form>
        )}
        <p className="mt-6 text-center text-small">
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
