import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { BlogCard } from '@/components/blog/BlogCard';
import { listBlogPosts } from '@/lib/blog';
import { formatLongDate } from '@/lib/dateFormat';
import { getLocale, getServerMessages } from '@/lib/i18n';
import { pageMetadata } from '@/lib/pageMeta';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return pageMetadata({
    title: messages.blog.meta.title,
    description: messages.blog.meta.description,
  });
}

/**
 * `/blog` — Figma "Blog" (518:4613): the newest article as a wide white card, then the rest,
 * newest first, four to a row. The design draws no page heading, so the H1 is for screen readers.
 */
export default async function BlogPage() {
  const locale = await getLocale();
  const [posts, { messages }] = await Promise.all([listBlogPosts(locale), getServerMessages()]);
  const t = messages.blog;
  const months = messages.partners.bookingPopup.calendar.months;
  const [featured, ...rest] = posts;
  const date = featured && formatLongDate(featured.publishedAt, months, t.dateTemplate);

  return (
    <div className="bg-surface-light">
      <div className="mx-auto max-w-page px-4 pb-16 pt-32 sm:px-6 sm:pt-[185px] lg:px-12 lg:pb-[150px]">
        {featured ? (
          <h1 className="sr-only">{t.heading}</h1>
        ) : (
          <>
            <h1 className="type-h2 text-center text-ink">{t.heading}</h1>
            <p className="mt-10 text-lead text-muted">{t.empty}</p>
          </>
        )}

        {featured && (
          <article className="relative flex flex-col gap-6 rounded-[36px] bg-white p-4 sm:p-6 lg:flex-row lg:items-center lg:gap-10 lg:p-12">
            <div className="relative aspect-[515/325] w-full shrink-0 overflow-hidden rounded-[24px] bg-neutral-100 lg:w-[515px] lg:max-w-[45%] lg:rounded-[36px]">
              {featured.coverUrl && (
                <Image
                  src={featured.coverUrl}
                  alt=""
                  fill
                  priority
                  sizes="(min-width: 1024px) 515px, 100vw"
                  className="object-cover"
                />
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-6 [overflow-wrap:anywhere] lg:gap-10">
              <div className="flex flex-col gap-3.5 text-neutral-800">
                <h2 className="line-clamp-3 text-[24px] font-bold leading-9">{featured.title}</h2>
                <p className="line-clamp-2 text-[16px] leading-6">{featured.excerpt}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-6">
                <dl className="flex flex-wrap gap-x-[30px] gap-y-3">
                  {featured.category && <Meta label={t.category} value={featured.category} />}
                  {date && <Meta label={t.publicationDate} value={date} />}
                </dl>
                {/* The link's hit area covers the whole card. */}
                <Link
                  href={`/blog/${featured.slug}`}
                  className="inline-flex h-12 min-w-[152px] items-center justify-center gap-2 rounded-pill bg-accent px-6 text-[14px] leading-[18px] text-ink transition-colors duration-standard ease-expo after:absolute after:inset-0 after:rounded-[36px] after:content-[''] hover:bg-accent-600 focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-accent"
                >
                  {t.readMore}
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="M6 14 14 6M14 6H7M14 6v7"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Link>
              </div>
            </div>
          </article>
        )}

        {rest.length > 0 && (
          <ul className="mt-10 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:mt-[92px] lg:grid-cols-4 lg:gap-y-[104px]">
            {rest.map((post) => (
              <li key={post.id}>
                <BlogCard post={post} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[14px] font-bold leading-[18px] text-neutral-800">{label}</dt>
      <dd className="text-[16px] leading-6 text-neutral-700">{value}</dd>
    </div>
  );
}
