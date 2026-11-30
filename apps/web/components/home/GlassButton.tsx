'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * The big buttons' hover (Figma `BTN` 218:186 → 218:189, Smart Animate, Bouncy, 2.396s): the pill
 * fills gold, the label and arrow turn dark and the label grows from 20 to 24px.
 */
const BOUNCE = 'duration-[2396ms] ease-[var(--spring-bouncy)]';
const FILL_ON_HOVER =
  'relative isolate before:absolute before:inset-0 before:-z-10 before:rounded-pill before:bg-accent before:opacity-0 before:transition-opacity before:duration-300 hover:before:opacity-100 focus-visible:before:opacity-100 ';

/**
 * The tall dark "glass" pill used on the black bands (Figma `BTN` instances at
 * 231×108): a vertical #060606→#141414 gradient with a 1px highlight along the
 * top and bottom edges that is brightest in the middle and fades towards the
 * ends — drawn with two inset shadows, which follow the pill's curvature.
 */
const CLASSES =
  'group inline-flex h-16 max-w-full min-w-[160px] shrink-0 items-center text-center sm:whitespace-nowrap justify-center gap-1 rounded-pill ' +
  FILL_ON_HOVER +
  'bg-gradient-to-b from-[#060606] to-neutral-900 px-8 text-[20px] leading-7 text-white ' +
  'shadow-[inset_0_1px_0_rgba(255,255,255,0.38),inset_0_-1px_0_rgba(255,255,255,0.28)] ' +
  'transition-[color,box-shadow] duration-300 hover:text-ink hover:shadow-none focus-visible:text-ink ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ' +
  'sm:h-[108px] sm:min-w-[231px] sm:px-6 ' +
  // On a phone the dark glass pill barely shows against the black band: use the gold primary there.
  'max-sm:from-accent max-sm:to-accent max-sm:text-ink max-sm:shadow-none';

/** Same size and shape as the glass pill, in the gold primary colour. */
const ACCENT =
  'group inline-flex h-16 max-w-full min-w-[160px] shrink-0 items-center text-center sm:whitespace-nowrap justify-center gap-1 rounded-pill bg-accent px-8 text-[20px] leading-7 text-ink ' +
  'transition-colors duration-standard ease-expo hover:bg-accent-600 ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ' +
  'sm:h-[108px] sm:min-w-[231px] sm:px-6';

/** The light-grey pill (Figma `BTN` 471:1778, #e5e7e8 with #3d3d3d label) for buttons on the page background. */
const LIGHT =
  'group inline-flex h-16 max-w-full min-w-[160px] shrink-0 items-center text-center sm:whitespace-nowrap justify-center gap-1 rounded-pill bg-neutral-100 px-8 text-[20px] leading-7 text-neutral-800 ' +
  FILL_ON_HOVER +
  'transition-colors duration-300 hover:text-ink ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ' +
  'sm:h-[108px] sm:min-w-[231px] sm:px-6';

export function GlassButton({
  children,
  onClick,
  href,
  className = '',
  tone = 'glass',
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  className?: string;
  /** `accent` is the gold primary pill: use it where the dark glass would disappear into a black band. */
  tone?: 'glass' | 'accent' | 'light';
}) {
  const classes = tone === 'accent' ? ACCENT : tone === 'light' ? LIGHT : CLASSES;
  // The gold primary is already at the design's hover colour: it only nudges its arrow.
  const grows = tone !== 'accent';
  const content = (
    <>
      <span
        className={
          grows
            ? `transition-transform ${BOUNCE} sm:motion-safe:group-hover:scale-[1.2]`
            : undefined
        }
      >
        {children}
      </span>
      <span
        aria-hidden="true"
        className={`flex size-[34px] shrink-0 items-center justify-center transition-transform ${
          grows
            ? `${BOUNCE} sm:motion-safe:group-hover:translate-x-[10px]`
            : 'duration-standard ease-expo group-hover:translate-x-0.5 group-hover:-translate-y-0.5'
        }`}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path
            d="M7 17 17 7M17 7H8.5M17 7v8.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </>
  );
  if (href) {
    return (
      <Link href={href} className={`${classes} ${className}`}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={`${classes} ${className}`}>
      {content}
    </button>
  );
}
