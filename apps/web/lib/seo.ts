/**
 * Server-only fetch of the admin-managed `seo.site` setting. Never throws: with
 * the API unreachable or a field left blank, the site's built-in text is used.
 */
import { apiBase } from '@/lib/env';
import type { Locale } from '@/lib/i18n';

export interface SeoOverrides {
  title: string | null;
  description: string | null;
  keywords: string | null;
  /** Extra meta tags, the same in every language; a repeated name keeps every value. */
  tags: Record<string, string[]>;
}

type Localized = Partial<Record<Locale, string | null>>;

export async function getSeoOverrides(locale: Locale): Promise<SeoOverrides> {
  const none = { title: null, description: null, keywords: null, tags: {} };
  try {
    const res = await fetch(`${apiBase()}/settings/public`, { next: { revalidate: 60 } });
    if (!res.ok) return none;
    const data = (await res.json()) as {
      'seo.site'?: {
        title?: Localized;
        description?: Localized;
        keywords?: Localized;
        tags?: { name: string; content: string }[];
      };
    };
    const seo = data['seo.site'];
    const tags: Record<string, string[]> = {};
    for (const { name, content } of seo?.tags ?? []) (tags[name] ??= []).push(content);
    return {
      title: seo?.title?.[locale] || null,
      description: seo?.description?.[locale] || null,
      keywords: seo?.keywords?.[locale] || null,
      tags,
    };
  } catch {
    return none;
  }
}
