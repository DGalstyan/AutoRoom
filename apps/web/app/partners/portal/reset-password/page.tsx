import type { Metadata } from 'next';
import { PortalResetPasswordForm } from '@/components/partners/portal/PortalResetPasswordForm';
import { getServerMessages } from '@/lib/i18n';
import { pageMetadata } from '@/lib/pageMeta';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return pageMetadata({
    title: messages.partners.portal.resetPassword.heading,
    description: messages.partners.portal.meta.description,
  });
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <PortalResetPasswordForm token={token ?? ''} />;
}
