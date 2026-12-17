import type { Metadata } from 'next';
import { Inter, Noto_Sans_Armenian } from 'next/font/google';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import './globals.css';
import { Header } from '@/components/shared/Header';
import { Footer } from '@/components/shared/Footer';
import { LeadWidgetProvider } from '@/components/shared/LeadWidgetProvider';
import { MessengersProvider } from '@/components/shared/MessengersProvider';
import { CompareProvider } from '@/components/shared/CompareProvider';
import { CompareModal } from '@/components/shared/CompareModal';
import { CompareBar } from '@/components/shared/CompareBar';
import { LocaleProvider } from '@/components/shared/LocaleProvider';
import { MaintenanceNotice } from '@/components/shared/MaintenanceNotice';
import { getBrandingLogos } from '@/lib/branding';
import { getContacts } from '@/lib/contacts';
import { getServerMessages } from '@/lib/i18n';
import { getSeoOverrides } from '@/lib/seo';
import { hasMaintenancePreview, isMaintenanceMode } from '@/lib/settings';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
});

// The design's own Armenian face (SF Armenian, variable weight). It has no Latin glyphs,
// so Sora/Inter still draw Latin and digits; the fuller file leads and the smaller one
// covers whatever it lacks, with Noto Sans Armenian as the last resort.
const sfArmenian = localFont({
  src: './fonts/SF-Armenian.woff2',
  variable: '--font-sf-am',
  weight: '1 1000',
  display: 'swap',
});
const sfArmenianAlt = localFont({
  src: './fonts/SFArmenian.woff2',
  variable: '--font-sf-am-alt',
  weight: '1 1000',
  display: 'swap',
});

// Neither Sora nor Inter has Armenian glyph coverage — this is the fallback
// that actually renders Armenian text; see design-tokens.md's font stack.
const notoSansArmenian = Noto_Sans_Armenian({
  variable: '--font-noto-am',
  subsets: ['armenian'],
  // The design's Armenian face (SF Armenian) is narrower than Noto's default width;
  // the variable `wdth` axis lets text be condensed with `font-stretch` to match it.
  axes: ['wdth'],
  display: 'swap',
});

/** The tab title and search description follow the visitor's language like everything else on the page. */
export async function generateMetadata(): Promise<Metadata> {
  const { locale, messages } = await getServerMessages();
  const seo = await getSeoOverrides(locale);
  const title = seo.title ?? messages.common.meta.title;
  const description = seo.description ?? messages.common.meta.description;
  const origin = await requestOrigin();
  // Link previews (Facebook, Telegram, WhatsApp, X): a picture, title and description in the
  // visitor's language. Pages with their own picture (a car) override `openGraph.images`.
  const image = { url: '/og/default.jpg', width: 1200, height: 630, alt: title };
  return {
    metadataBase: origin ? new URL(origin) : undefined,
    title,
    description,
    keywords: seo.keywords ?? undefined,
    other: seo.tags,
    openGraph: {
      type: 'website',
      siteName: 'AutoRoom',
      locale: OG_LOCALE[locale],
      title,
      description,
      images: [image],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

const OG_LOCALE = { hy: 'hy_AM', en: 'en_US', ru: 'ru_RU' } as const;

/** This request's own origin, so the share-image URL is absolute without hardcoding a host. */
async function requestOrigin(): Promise<string | null> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!host) return null;
  const proto =
    h.get('x-forwarded-proto') ?? (process.env.NODE_ENV === 'production' ? 'https' : 'http');
  return `${proto}://${host}`;
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Server-side only: never throws (see `getBrandingLogos`/`getContacts`),
  // so an unreachable API at build/render time still yields a normal page
  // with `BrandLogo`'s bundled-default fallback and an empty contacts block
  // rather than a broken build.
  const logo = await getBrandingLogos();
  const contacts = await getContacts();
  const { locale, messages, enabledLocales } = await getServerMessages();
  // The preview cookie only matters while maintenance is actually on — no
  // need to read it (or its own cookie-store round trip) otherwise.
  const maintenance = (await isMaintenanceMode()) && !(await hasMaintenancePreview());

  return (
    <html
      lang={locale}
      className={`${inter.variable} ${notoSansArmenian.variable} ${sfArmenian.variable} ${sfArmenianAlt.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-surface-light font-body text-body text-ink">
        {maintenance ? (
          // Every route behind one notice while `features.toggles.maintenanceMode`
          // is on — admin's own copy: "Does not affect this panel." (apps/admin
          // is a separate app, so it's never gated by this).
          <MaintenanceNotice
            heading={messages.common.maintenanceHeading}
            body={messages.common.maintenanceBody}
          />
        ) : (
          <LocaleProvider locale={locale} messages={messages} enabledLocales={enabledLocales}>
            <MessengersProvider links={contacts.messengers}>
              <LeadWidgetProvider>
                <CompareProvider>
                  <Header logo={logo} />
                  <main className="flex-1">{children}</main>
                  <Footer logo={logo} contacts={contacts} />
                  {/* StickyCta removed for now, per request — component untouched,
                    just not mounted here. Re-add <StickyCta /> to bring it back. */}
                  <CompareModal />
                  <CompareBar />
                </CompareProvider>
              </LeadWidgetProvider>
            </MessengersProvider>
          </LocaleProvider>
        )}
      </body>
    </html>
  );
}
