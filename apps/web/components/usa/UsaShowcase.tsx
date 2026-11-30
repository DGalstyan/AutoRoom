'use client';

import Image from 'next/image';
import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Photo-card band — a 1440×968 black block of seven rounded photo cards with a translucent play
 * disc, on the homepage (Figma `Component 2`, 471:1047 → 471:1057) and the USA page.
 *
 * At rest one 21×14 card sits dead centre, the others parked above and below the frame. When the
 * pointer enters the band they fly to their places (Smart Animate, Slow spring, 3.12s) and fly
 * back when it leaves. A card under the pointer grows to 426/346 of its size, softens and lifts
 * (471:1038 → 471:1042, Gentle, 1.4s). Cards sit at fixed 1440-canvas coordinates, scaled to the
 * viewport width. Without hover (touch) or with reduced motion the cards are shown in place; below
 * `lg` they are a plain grid.
 */
const W = 1440;
const H = 968;

interface Pose {
  x: number;
  y: number;
  w: number;
  h: number;
}

const CARDS: { photo: number; from: Pose; to: Pose }[] = [
  // centre card: tiny → the middle of the mosaic
  {
    photo: 1,
    from: { x: 709.56, y: 477, w: 20.879, h: 14 },
    to: { x: 545, y: 365, w: 350, h: 235 },
  },
  // the three parked above the frame
  {
    photo: 1,
    from: { x: 532.1, y: -432, w: 410.129, h: 265 },
    to: { x: 545, y: 59, w: 350, h: 226 },
  },
  {
    photo: 2,
    from: { x: 1022, y: -261, w: 346, h: 222 },
    to: { x: 1000, y: 211, w: 350, h: 225 },
  },
  {
    photo: 3,
    from: { x: 93, y: -289, w: 393.724, h: 254 },
    to: { x: 80, y: 211, w: 350, h: 226 },
  },
  // the three parked below it
  {
    photo: 4,
    from: { x: 1010, y: 998, w: 435.483, h: 292 },
    to: { x: 1000, y: 546, w: 350, h: 235 },
  },
  {
    photo: 4,
    from: { x: 598, y: 1151, w: 346, h: 232 },
    to: { x: 545, y: 674, w: 350, h: 235 },
  },
  {
    photo: 5,
    from: { x: 183, y: 983, w: 346, h: 232 },
    to: { x: 80, y: 556, w: 350, h: 235 },
  },
];

/** No hover to start it, or motion not wanted: the cards just sit in their places. */
const STILL = '(hover: none), (prefers-reduced-motion: reduce)';

function subscribeStill(onChange: () => void) {
  const query = window.matchMedia(STILL);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function Card({ photo, hoverable = false }: { photo: number; hoverable?: boolean }) {
  return (
    <div
      className={`absolute inset-0 overflow-hidden rounded-[48px] bg-white max-lg:rounded-[24px] ${
        hoverable
          ? 'transition-[transform,box-shadow] duration-[1405ms] ease-[var(--spring-gentle)] motion-safe:group-hover:scale-[1.23] group-hover:shadow-[0_4px_34px_rgba(255,255,255,0.05)]'
          : ''
      }`}
    >
      <Image
        src={`/images/usa/showcase/photo-${photo}.webp`}
        alt=""
        fill
        sizes="440px"
        className={`object-cover object-[50%_18%] ${
          hoverable
            ? 'transition-[filter] duration-[1405ms] ease-[var(--spring-gentle)] group-hover:blur-[4px]'
            : ''
        }`}
      />
      {/* Figma's play disc: 66px on the 346px card ⇒ 19% of the card width. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/usa/showcase/play-a.svg"
        alt=""
        className="absolute left-1/2 top-1/2 aspect-square w-[19%] -translate-x-1/2 -translate-y-1/2"
      />
    </div>
  );
}

export function UsaShowcase() {
  const [scale, setScale] = useState(1);
  const [entered, setEntered] = useState(false);
  const still = useSyncExternalStore(
    subscribeStill,
    () => window.matchMedia(STILL).matches,
    () => false,
  );
  const open = still || entered;

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScale(Math.min(1, window.innerWidth / W));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const stageHeight = Math.round(H * scale);

  return (
    <section aria-hidden="true" className="bg-black">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-3 px-4 py-14 sm:px-6 lg:hidden">
        {[1, 2, 3, 4, 5, 4].map((photo, index) => (
          <div key={index} className="relative aspect-[346/232]">
            <Card photo={photo} />
          </div>
        ))}
      </div>

      <div
        className="hidden justify-center overflow-hidden lg:flex"
        style={{ height: stageHeight }}
        onPointerEnter={() => setEntered(true)}
        onPointerLeave={() => setEntered(false)}
        data-open={open}
      >
        <div className="relative shrink-0" style={{ width: W * scale, height: stageHeight }}>
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{ width: W, height: H, transform: `scale(${scale})` }}
          >
            {CARDS.map((card, index) => {
              const pose = open ? card.to : card.from;
              return (
                <div
                  key={index}
                  className={`group absolute hover:z-10 ${
                    still
                      ? ''
                      : 'transition-[left,top,width,height] duration-[3123ms] ease-[var(--spring-slow)]'
                  }`}
                  style={{ left: pose.x, top: pose.y, width: pose.w, height: pose.h }}
                >
                  <Card photo={card.photo} hoverable />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
