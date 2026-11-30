'use client';

import { useEffect, useRef, type ReactNode } from 'react';

const CLIPPED = 'inset(0 calc(100% - 25px) 0 0)';
const OPEN = 'inset(0 0 0 0)';

/**
 * Opens its text from a 25px sliver to full width over 1s (Figma 429:250 → 429:254, ease out).
 * The prototype starts it on mouse enter; here it also starts when scrolled into view, so touch
 * visitors get the sentence too. Without JavaScript or with reduced motion it is simply shown.
 */
export function WipeIn({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current;
    // The clip goes on the inner span: an observed element that clips itself away never counts as
    // fully visible.
    const text = node?.firstElementChild as HTMLElement | null | undefined;
    if (!node || !text || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    text.style.clipPath = CLIPPED;
    const open = () => {
      text.style.transition = 'clip-path 1000ms ease-out';
      text.style.clipPath = OPEN;
      observer.disconnect();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) open();
      },
      // Once the line is comfortably on screen, not at its first pixel.
      { threshold: 0.9, rootMargin: '0px 0px -15% 0px' },
    );
    observer.observe(node);
    node.addEventListener('pointerenter', open);
    return () => {
      observer.disconnect();
      node.removeEventListener('pointerenter', open);
      text.style.clipPath = '';
    };
  }, []);

  return (
    <span ref={ref} className="inline-block">
      <span className="inline-block">{children}</span>
    </span>
  );
}
