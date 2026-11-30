/**
 * Server-only fetch of published blog articles (`apps/api`'s `GET /public/blog`).
 * Same contract as `lib/faq.ts`: `no-store` so an unpublish in admin shows on the
 * next load, never throws (an unreachable API resolves to "no articles"), and
 * each text field falls back to Armenian when the visitor's language has none.
 */

import type { Locale } from '@/lib/i18n';
import { apiBase } from '@/lib/env';

type Localized = { hy?: string; ru?: string; en?: string } | null;

interface BlogRecord {
  id: string;
  slug: string;
  title: Localized;
  excerpt: Localized;
  body: Localized;
  coverUrl: string | null;
  category?: Localized;
  authorName?: string | null;
  publishedAt: string | null;
}

export interface BlogSection {
  /** Null only for text written before the first `## ` line. */
  heading: string | null;
  paragraphs: string[];
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  sections: BlogSection[];
  coverUrl: string | null;
  category: string;
  authorName: string;
  readingMinutes: number;
  publishedAt: string | null;
}

/** An average adult reading speed; the figure shown is a rough guide, never less than a minute. */
const WORDS_PER_MINUTE = 200;

/**
 * Article text is plain text from the admin: blank lines separate paragraphs, and a line starting
 * `## ` opens a section (its text becomes the heading and a table-of-contents entry).
 */
export function parseSections(body: string): BlogSection[] {
  const sections: BlogSection[] = [];
  let lines: string[] = [];
  const current = () => {
    if (sections.length === 0) sections.push({ heading: null, paragraphs: [] });
    return sections[sections.length - 1];
  };
  const flush = () => {
    const paragraph = lines.join('\n').trim();
    if (paragraph) current().paragraphs.push(paragraph);
    lines = [];
  };
  for (const line of body.split(/\r?\n/)) {
    const heading = /^##\s+(.+)$/.exec(line.trim());
    if (heading) {
      flush();
      sections.push({ heading: heading[1].trim(), paragraphs: [] });
    } else if (line.trim() === '') {
      flush();
    } else {
      lines.push(line);
    }
  }
  flush();
  return sections;
}

const base = apiBase;

const pick = (text: Localized, locale: Locale) => text?.[locale] ?? text?.hy ?? '';

function toPost(record: BlogRecord, locale: Locale): BlogPost {
  const sections = parseSections(pick(record.body, locale));
  const words = sections
    .flatMap((section) => [section.heading ?? '', ...section.paragraphs])
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return {
    id: record.id,
    slug: record.slug,
    title: pick(record.title, locale),
    // The cards always carry a line of text: without a summary, the article's opening stands in.
    excerpt:
      pick(record.excerpt, locale) ||
      (sections.find((section) => section.paragraphs.length)?.paragraphs[0] ?? ''),
    sections,
    coverUrl: record.coverUrl,
    category: pick(record.category ?? null, locale),
    authorName: record.authorName ?? '',
    readingMinutes: Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)),
    publishedAt: record.publishedAt,
  };
}

export async function listBlogPosts(locale: Locale = 'hy'): Promise<BlogPost[]> {
  try {
    const res = await fetch(`${base()}/public/blog?take=100`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { items: BlogRecord[] };
    return data.items.map((record) => toPost(record, locale));
  } catch {
    return [];
  }
}

export async function getBlogPost(slug: string, locale: Locale = 'hy'): Promise<BlogPost | null> {
  try {
    const res = await fetch(`${base()}/public/blog/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return toPost((await res.json()) as BlogRecord, locale);
  } catch {
    return null;
  }
}
