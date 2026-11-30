import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ArticleBody } from '@/components/blog/ArticleBody';
import { BlogCard } from '@/components/blog/BlogCard';
import { getBlogPost, listBlogPosts } from '@/lib/blog';
import { formatLongDate } from '@/lib/dateFormat';
import { getLocale, getServerMessages } from '@/lib/i18n';
import { interpolate } from '@/lib/messages';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug, await getLocale());
  if (!post) return {};
  return { title: `${post.title} — AutoRoom`, description: post.excerpt || undefined };
}

/**
 * `/blog/[slug]` — Figma "Blog inner" (518:4464): the cover with the title over its darkened foot,
 * the text beside its details and contents, then up to four similar articles.
 */
export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await getLocale();
  const [post, all, { messages }] = await Promise.all([
    getBlogPost(slug, locale),
    listBlogPosts(locale),
    getServerMessages(),
  ]);
  if (!post) notFound();
  const t = messages.blog;
  const months = messages.partners.bookingPopup.calendar.months;

  const others = all.filter((other) => other.slug !== post.slug);
  // Same topic first, then the newest of the rest.
  const sameTopic = (other: (typeof others)[number]) =>
    Boolean(post.category) && other.category === post.category;
  const similar = [
    ...others.filter(sameTopic),
    ...others.filter((other) => !sameTopic(other)),
  ].slice(0, 4);

  const details = [
    {
      label: t.publicationDate,
      value: formatLongDate(post.publishedAt, months, t.dateTemplate),
    },
    { label: t.category, value: post.category },
    { label: t.readingTime, value: interpolate(t.minutes, { n: String(post.readingMinutes) }) },
    { label: t.author, value: post.authorName },
  ].filter((detail) => detail.value);

  return (
    <div className="bg-white">
      <article>
        <header className="relative flex min-h-[360px] items-end justify-center bg-ink sm:min-h-[440px] lg:min-h-[535px]">
          {post.coverUrl && (
            <Image
              src={post.coverUrl}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(20,20,20,0),rgba(20,20,20,0.88)_75.5%,#141414)]"
          />
          <h1 className="type-h2 relative max-w-page px-4 pb-10 pt-32 text-center text-white [overflow-wrap:anywhere] sm:px-6 lg:px-12 lg:pb-[43px]">
            {post.title}
          </h1>
        </header>

        <ArticleBody
          sections={post.sections}
          labels={{ contents: t.contents, introduction: t.introduction, readFull: t.readFull }}
          details={
            <dl className="grid grid-cols-2 gap-5 text-[14px] leading-[18px]">
              {details.map((detail) => (
                <div key={detail.label} className="flex flex-col gap-1.5">
                  <dt className="font-medium text-neutral-800">{detail.label}</dt>
                  <dd className="text-neutral-700 [overflow-wrap:anywhere]">{detail.value}</dd>
                </div>
              ))}
            </dl>
          }
        />
      </article>

      {similar.length > 0 && (
        <section aria-labelledby="similar-news" className="bg-neutral-50">
          <div className="mx-auto max-w-page px-4 py-14 sm:px-6 lg:px-12 lg:py-[150px]">
            <h2
              id="similar-news"
              className="stretch-90 text-center text-[28px] font-bold leading-10 text-ink lg:text-[36px] lg:leading-[48px]"
            >
              {t.similar}
            </h2>
            <ul className="mt-9 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {similar.map((other) => (
                <li key={other.id}>
                  <BlogCard post={other} heading="h3" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
