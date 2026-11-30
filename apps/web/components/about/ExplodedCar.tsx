'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Messages } from '@/lib/i18n';

/** The 1344×690 frame of Figma `Car animation` (523:6484). */
const W = 1344;
const H = 690;
const FRAMES = 15;
const LAST = FRAMES - 1;
/** The prototype chains the frames with no pause; this spacing plays the whole opening in about 1s. */
const FRAME_MS = 70;

/** Callout opacity on each frame, as drawn (the file's one outlier on frame 8 is smoothed). */
const LABEL_OPACITY = [0, 0.02, 0.03, 0.05, 0.1, 0.2, 0.3, 0.35, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

type Point = [number, number];

/**
 * Each callout of the final frame (523:8361), in frame coordinates: the pill (its left edge, or
 * its right edge where it sits left of the marker, so longer translations grow away from it), the
 * gold ring beside it and the dot on the car.
 */
const CALLOUTS: {
  key: keyof Messages['about']['whyChooseUs']['callouts'];
  pill: { top: number; left?: number; right?: number; maxWidth: number };
  ring: Point;
  dot: Point;
}[] = [
  { key: 'pricing', pill: { top: 43, left: 987, maxWidth: 302 }, ring: [969, 68], dot: [969, 164] },
  { key: 'secure', pill: { top: 47, right: 566, maxWidth: 320 }, ring: [578, 72], dot: [578, 168] },
  {
    key: 'experience',
    pill: { top: 192, right: 335, maxWidth: 300 },
    ring: [348, 221],
    dot: [348, 317],
  },
  {
    key: 'imported',
    pill: { top: 193, left: 1086, maxWidth: 252 },
    ring: [1139, 177],
    dot: [1043, 177],
  },
  {
    key: 'branches',
    pill: { top: 403, left: 21, maxWidth: 260 },
    ring: [136, 390],
    dot: [232, 390],
  },
  {
    key: 'deliveries',
    pill: { top: 413, left: 1114, maxWidth: 224 },
    ring: [1099, 438],
    dot: [1099, 342],
  },
  {
    key: 'response',
    pill: { top: 608, right: 471, maxWidth: 360 },
    ring: [483, 608],
    dot: [483, 512],
  },
  {
    key: 'network',
    pill: { top: 613, left: 655, maxWidth: 560 },
    ring: [641, 638],
    dot: [641, 542],
  },
];

const src = (index: number) =>
  `/images/about/anatomy/frame-${String(index + 1).padStart(2, '0')}.webp`;

function useMedia(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * «Why choose AutoRoom» — a car that comes apart and names the company's strengths on its parts.
 * Fifteen frames play when the pointer enters and it snaps back together when it leaves, as in the
 * prototype. Touch screens play it once when it scrolls into view; with reduced motion it is shown
 * already open. Below `lg` the callouts are a list under the picture.
 */
export function ExplodedCar({
  labels,
  alt,
}: {
  labels: Messages['about']['whyChooseUs']['callouts'];
  alt: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  /** Counts plays, so a pointer that leaves while frames are still loading cancels that play. */
  const run = useRef(0);
  const [frame, setFrame] = useState(0);
  const [load, setLoad] = useState(false);
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const touch = useMedia('(hover: none)');
  const shown = reduced ? LAST : frame;

  const stop = useCallback(() => {
    run.current += 1;
    window.clearInterval(timer.current);
  }, []);

  const play = useCallback(async () => {
    stop();
    const mine = run.current;
    setLoad(true);
    // Wait for the pictures so no frame flashes empty.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const images = Array.from(ref.current?.querySelectorAll('img') ?? []);
    await Promise.all(images.map((image) => image.decode?.().catch(() => undefined)));
    if (mine !== run.current) return;
    timer.current = window.setInterval(() => {
      setFrame((current) => {
        if (current >= LAST) {
          window.clearInterval(timer.current);
          return LAST;
        }
        return current + 1;
      });
    }, FRAME_MS);
  }, [stop]);

  const reset = useCallback(() => {
    stop();
    setFrame(0);
  }, [stop]);

  // Fetch the other frames shortly before they can be needed.
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!touch || reduced || !node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          void play();
          observer.disconnect();
        }
      },
      { threshold: 0.8 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [touch, reduced, play]);

  useEffect(() => stop, [stop]);

  return (
    <div>
      <div
        ref={ref}
        data-frame={shown}
        onPointerEnter={touch || reduced ? undefined : () => void play()}
        onPointerLeave={touch || reduced ? undefined : reset}
        className="relative aspect-[1344/690] w-full overflow-hidden [container-type:inline-size]"
      >
        {Array.from({ length: FRAMES }, (_, index) =>
          index === 0 || load || reduced ? (
            // Plain images: pre-sized local frames that must swap instantly.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={index}
              src={src(index)}
              alt={index === 0 ? alt : ''}
              className={`absolute inset-0 size-full max-lg:scale-[1.35] ${index === shown ? 'opacity-100' : 'opacity-0'}`}
            />
          ) : null,
        )}

        <div className="absolute inset-0 hidden lg:block" style={{ opacity: LABEL_OPACITY[shown] }}>
          <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden="true">
            {CALLOUTS.map(({ key, ring, dot }) => (
              <g key={key}>
                <path d={`M${ring[0]} ${ring[1]}L${dot[0]} ${dot[1]}`} stroke="#d9d9d9" />
                <circle cx={dot[0]} cy={dot[1]} r="4.5" fill="#d9d9d9" />
                <circle cx={ring[0]} cy={ring[1]} r="3.5" fill="#d9d9d9" />
                <circle cx={ring[0]} cy={ring[1]} r="8" fill="none" stroke="#c8a24a" />
              </g>
            ))}
          </svg>
          {CALLOUTS.map(({ key, pill }) => (
            // Sizes are the design's (52px tall, 11.57px type) scaled with the frame.
            <p
              key={key}
              className="absolute flex min-h-[3.87cqw] w-max items-center rounded-[5.4cqw] bg-[#666e73]/20 px-[1.29cqw] py-[0.5cqw] text-[0.861cqw] font-medium leading-[1.076cqw] text-ink"
              style={{
                top: `${(pill.top / H) * 100}%`,
                left: pill.left === undefined ? undefined : `${(pill.left / W) * 100}%`,
                right: pill.right === undefined ? undefined : `${100 - (pill.right / W) * 100}%`,
                maxWidth: `${(pill.maxWidth / W) * 100}%`,
              }}
            >
              {labels[key]}
            </p>
          ))}
        </div>
      </div>

      <ul className="mt-6 flex flex-col gap-2 lg:hidden">
        {CALLOUTS.map(({ key }) => (
          <li
            key={key}
            className="flex items-start gap-3 rounded-lg bg-neutral-50 px-4 py-3 text-[14px] leading-5 text-ink"
          >
            <span
              aria-hidden="true"
              className="mt-1 size-2.5 shrink-0 rounded-full border-2 border-accent"
            />
            {labels[key]}
          </li>
        ))}
      </ul>
    </div>
  );
}
