'use client';

import { useEffect, useRef } from 'react';
import { useMessages } from '@/components/shared/LocaleProvider';

/**
 * About «Who we are» — Figma 523:5684 → 471:713 on the black band: only the statement's first line
 * shows, in grey; it then opens to the whole text and turns white (Smart Animate, ease out, 1.1s).
 * The prototype starts it on mouse enter; here it also starts once the band is well in view, so
 * touch visitors read it too. Without JavaScript or with reduced motion it is simply shown.
 */
export function MissionStatement() {
  const t = useMessages().about;
  const sectionRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const text = textRef.current;
    if (!section || !text || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const line = parseFloat(window.getComputedStyle(text).lineHeight) || 56;
    text.style.clipPath = `inset(0 0 calc(100% - ${line}px) 0)`;
    text.style.color = '#666e73';
    const open = () => {
      text.style.transition = 'clip-path 1100ms ease-out, color 1100ms ease-out';
      text.style.clipPath = 'inset(0 0 0 0)';
      text.style.color = '#ffffff';
      observer.disconnect();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) open();
      },
      { threshold: 0.6 },
    );
    observer.observe(section);
    section.addEventListener('pointerenter', open);
    return () => {
      observer.disconnect();
      section.removeEventListener('pointerenter', open);
      text.removeAttribute('style');
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="flex items-start justify-center bg-ink px-4 py-16 sm:px-6 lg:min-h-[500px] lg:px-12 lg:py-[110px]"
    >
      <p
        ref={textRef}
        className="stretch-85 mx-auto max-w-[1344px] text-center text-[22px] font-semibold leading-[34px] text-white sm:text-[28px] sm:leading-[42px] lg:text-[36px] lg:leading-[56px]"
      >
        {t.mission}
      </p>
    </section>
  );
}
