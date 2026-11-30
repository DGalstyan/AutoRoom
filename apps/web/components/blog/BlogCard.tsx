import Image from 'next/image';
import Link from 'next/link';
import type { BlogPost } from '@/lib/blog';

/** One article in the grids — Figma `News` (518:4701): a square photo, then the title and a line of text. */
export function BlogCard({
  post,
  heading: Heading = 'h2',
}: {
  post: BlogPost;
  heading?: 'h2' | 'h3';
}) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      className="group flex h-full flex-col gap-8 rounded-[24px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
    >
      <span className="relative block aspect-square w-full overflow-hidden rounded-[24px] bg-neutral-100">
        {post.coverUrl && (
          <Image
            src={post.coverUrl}
            alt=""
            fill
            sizes="(min-width: 1024px) 318px, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        )}
      </span>
      <span className="flex flex-col gap-2 text-neutral-700 [overflow-wrap:anywhere]">
        <Heading className="line-clamp-2 text-[16px] font-bold leading-5 group-hover:text-ink">
          {post.title}
        </Heading>
        <span className="line-clamp-2 text-[12px] leading-4">{post.excerpt}</span>
      </span>
    </Link>
  );
}
