import Image from 'next/image';
import Link from 'next/link';

/** The prototype's hover (Figma 471:767 → 471:777): Smart Animate, ease in and out, 0.6s. */
const HOVER = 'transition-all duration-[600ms] ease-in-out';

/**
 * One "Country" card of the direction picker (Figma 436:2024 / 436:2025). The
 * white card is inset inside a slightly wider box so the car render — drawn at
 * the box's full width along its bottom — bleeds out past the card's left and
 * right edges, exactly as in the design. Everything is positioned in % of the
 * box so it scales down on phones. On hover the card turns gold, the title and arrow grow and the
 * car comes forward.
 */
export function CountryCard({
  href,
  title,
  image,
  imageAlt,
  size,
}: {
  href: string;
  title: string;
  image: string;
  imageAlt: string;
  size: 'usa' | 'china';
}) {
  const g =
    size === 'usa'
      ? {
          box: 'lg:flex-1 min-[1400px]:w-[597px] min-[1400px]:flex-none aspect-[597/546]',
          card: 'left-[7.71%] right-[2.68%] top-0 bottom-[0.73%]',
          title: 'left-[calc(7.71%+24px)] top-[38px]',
          arrow: 'right-[calc(2.68%+24px)] top-6',
          img: 'aspect-[597/258] ',
          imgHover: 'lg:motion-safe:group-hover:[transform:translateY(-6px)_scale(1.047)]',
          imgW: 597,
          imgH: 258,
        }
      : {
          box: 'lg:flex-1 min-[1400px]:w-[588px] min-[1400px]:flex-none aspect-[588/546]',
          card: 'left-[7.14%] right-[1.87%] top-[0.37%] bottom-[0.37%]',
          title: 'left-[calc(7.14%+24px)] top-[40px]',
          arrow: 'right-[calc(1.87%+24px)] top-[26px]',
          img: 'aspect-[588/264]',
          imgHover: 'lg:motion-safe:group-hover:[transform:translateY(-8.5px)_scale(1.065)]',
          imgW: 588,
          imgH: 264,
        };

  return (
    <Link
      href={href}
      className={`group relative block w-full max-w-[597px] ${g.box} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent`}
    >
      <span
        className={`absolute rounded-[48px] bg-white group-hover:bg-accent ${HOVER} ${g.card}`}
        aria-hidden="true"
      />
      <span
        className={`stretch-90 absolute origin-left text-[24px] font-bold leading-9 text-neutral-800 group-hover:text-ink lg:group-hover:font-semibold lg:motion-safe:group-hover:translate-x-[10px] lg:motion-safe:group-hover:scale-150 ${HOVER} ${g.title}`}
      >
        {title}
      </span>
      <span
        aria-hidden="true"
        className={`absolute flex size-16 items-center justify-center rounded-full bg-[rgba(127,127,127,0.1)] text-ink group-hover:bg-white/10 group-hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18),0_2px_12px_rgba(0,0,0,0.08)] lg:motion-safe:group-hover:scale-[1.1875] ${HOVER} ${g.arrow}`}
      >
        <svg width="29" height="29" viewBox="0 0 29 29" fill="none">
          <path
            d="M8 21 21 8M21 8H10.5M21 8v10.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className={`absolute inset-x-0 bottom-0 block ${HOVER} ${g.img} ${g.imgHover}`}>
        <Image
          src={image}
          alt={imageAlt}
          width={g.imgW * 2}
          height={g.imgH * 2}
          sizes="(min-width: 1024px) 597px, 100vw"
          className="h-full w-full object-contain"
        />
      </span>
    </Link>
  );
}
