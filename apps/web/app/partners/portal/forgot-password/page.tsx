import type { Metadata } from 'next';
import { PortalForgotPasswordForm } from '@/components/partners/portal/PortalForgotPasswordForm';
import { getServerMessages } from '@/lib/i18n';
import { pageMetadata } from '@/lib/pageMeta';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return pageMetadata({
    title: messages.partners.portal.forgotPassword.heading,
    description: messages.partners.portal.meta.description,
  });
}

export default function Page() {
  return <PortalForgotPasswordForm />;
}
