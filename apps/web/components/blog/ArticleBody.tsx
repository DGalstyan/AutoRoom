'use client';

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import type { BlogSection } from '@/lib/blog';

/** Below the sticky header, so a heading reached from the contents list isn't hidden under it. */
const SCROLL_OFFSET = 140;
const PADDING = 'px-4 py-10 sm:px-6 lg:py-[60px] lg:pl-[80px] lg:pr-[60px]';

const anchor = (index: number) => `section-${index + 1}`;

/**
 * The article's two columns (Figma "Blog inner" 518:4514 and "Blog / Opened" 518:4804): the text —
 * the opening section in its own ruled box, the rest cut off under a fade with «Read full article» —
 * and beside it the article's details and a table of contents that marks the section being read.
 * The whole text is always in the page (for search engines); collapsing only clips it.
 */
export function ArticleBody({
  sections,
  details,
  labels,
}: {
  sections: BlogSection[];
  /** Publication date, category and so on, rendered by the server. */
  details: ReactNode;
  labels: { contents: string; introduction: string; readFull: string };
}) {
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);
  const [active, setActive] = useState(0);
  const restRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef<number | null>(null);

  const hasHeadings = sections.some((section) => section.heading);
  // With a single block of text there is no separate opening box: the whole text is what collapses.
  const split = sections.length > 1;
  const titled = sections.map((section, index) => ({
    ...section,
    heading: section.heading ?? (index === 0 && hasHeadings ? labels.introduction : null),
  }));
  const contents = titled.flatMap((section, index) =>
    section.heading ? [{ index, heading: section.heading }] : [],
  );

  // Offer «Read full article» only when something is actually cut off.
  useEffect(() => {
    const node = restRef.current;
    if (!node || expanded) return;
    const measure = () => setClipped(node.scrollHeight - node.clientHeight > 1);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [expanded, sections]);

  // A link straight to a section opens the article.
  useEffect(() => {
    const match = /^#section-(\d+)$/.exec(window.location.hash);
    if (!match) return;
    pendingRef.current = Number(match[1]) - 1;
    const frame = requestAnimationFrame(() => setExpanded(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!expanded || pendingRef.current === null) return;
    document.getElementById(anchor(pendingRef.current))?.scrollIntoView({ behavior: 'smooth' });
    pendingRef.current = null;
  }, [expanded]);

  useEffect(() => {
    const spy = () => {
      let current = 0;
      sections.forEach((_, index) => {
        const node = document.getElementById(anchor(index));
        // A section still hidden below the fade has not been reached.
        const hidden = !expanded && index > 1;
        if (node && !hidden && node.getBoundingClientRect().top <= SCROLL_OFFSET + 20) {
          current = index;
        }
      });
      setActive(current);
    };
    spy();
    window.addEventListener('scroll', spy, { passive: true });
    return () => window.removeEventListener('scroll', spy);
  }, [expanded, sections]);

  function goTo(event: MouseEvent, index: number) {
    event.preventDefault();
    window.history.replaceState(null, '', `#${anchor(index)}`);
    setActive(index);
    if (expanded || index === 0) {
      document.getElementById(anchor(index))?.scrollIntoView({ behavior: 'smooth' });
    } else {
      pendingRef.current = index;
      setExpanded(true);
    }
  }

  const renderSection = (section: (typeof titled)[number], index: number) => (
    <section key={index} id={anchor(index)} className="scroll-mt-[140px]">
      {section.heading && (
        <h2 className="mb-2 text-[20px] font-bold leading-8 text-neutral-800">{section.heading}</h2>
      )}
      <div className="flex flex-col gap-2 text-[16px] leading-6 text-neutral-700 [overflow-wrap:anywhere]">
        {section.paragraphs.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </section>
  );

  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,870fr)_minmax(0,570fr)]">
      <div className="lg:border-r lg:border-neutral-500">
        {split && (
          <div className={`border-b border-neutral-100 ${PADDING}`}>
            {renderSection(titled[0], 0)}
          </div>
        )}
        <div
          ref={restRef}
          className={`relative flex flex-col gap-6 ${PADDING} ${expanded ? '' : 'max-h-[680px] overflow-hidden'}`}
        >
          {titled.map((section, index) =>
            split && index === 0 ? null : renderSection(section, index),
          )}
          {!expanded && clipped && (
            <div className="absolute inset-x-0 bottom-0 flex h-[186px] items-center justify-center bg-gradient-to-b from-white/0 from-[19.6%] to-white to-[62.9%] pt-[30px]">
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="inline-flex h-[49px] items-center gap-1 rounded-[48px] bg-ink px-5 text-[14px] leading-[18px] text-white hover:bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {labels.readFull}
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M10 4v12m0 0 5-5m-5 5-5-5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Phones read the details and contents first, then the text. */}
      <aside className="order-first border-t border-neutral-100 px-4 py-10 sm:px-6 lg:order-none lg:py-16 lg:pl-[60px] lg:pr-[80px]">
        <div className="flex flex-col gap-10 lg:sticky lg:top-[120px] lg:gap-16">
          {details}
          {contents.length > 0 && (
            <nav aria-label={labels.contents} className="flex flex-col gap-3.5">
              <p className="text-[16px] font-bold leading-5 text-neutral-800">{labels.contents}</p>
              <ul className="flex flex-col gap-4 rounded-[16px] bg-neutral-50 p-[18px]">
                {contents.map(({ index, heading }) => (
                  <li key={index} className="ms-6 list-disc text-neutral-800">
                    <a
                      href={`#${anchor(index)}`}
                      onClick={(event) => goTo(event, index)}
                      aria-current={active === index ? 'location' : undefined}
                      className={`block text-[16px] font-medium leading-5 hover:text-accent-600 ${active === index ? 'text-accent' : ''}`}
                    >
                      {heading}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
      </aside>
    </div>
  );
}
