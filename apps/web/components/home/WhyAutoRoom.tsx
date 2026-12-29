import Image from 'next/image';
import { Reveal } from '@/components/ui/Reveal';
import { CountUp } from '@/components/ui/CountUp';

interface Hotspot {
  text: string;
  left: string;
  top: string;
  width: string;
  height: string;
}

/**
 * "Ինչո՞ւ ընտրել AutoRoom-ը" — Figma 436:1911 layout: a 971×555 car picture with three white-80%
 * callout pills, next to four big stats. The car is the assembled first frame of the About page's
 * exploded view (QA report: use the About section's car), with its white backdrop cut out.
 */
export function WhyAutoRoom({
  heading,
  hotspots,
  stats,
}: {
  heading: string;
  hotspots: Hotspot[];
  stats: { value: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-8 lg:gap-16">
      <h2 className="type-h2 text-center text-ink">{heading}</h2>

      <div className="flex flex-col gap-10 lg:flex-row lg:items-center lg:gap-[60px]">
        <Reveal className="relative aspect-[971/555.437] w-full lg:flex-1">
          <Image
            src="/images/home/v2/why-car.webp"
            alt={heading}
            fill
            sizes="(min-width: 1024px) 971px, 100vw"
            className="object-contain p-[8%]"
          />

          {hotspots.map((spot) => (
            <p
              key={spot.text}
              className="absolute hidden items-center rounded-[72px] bg-white/80 px-[1.8%] text-[11.572px] font-medium leading-[14.465px] text-ink lg:flex"
              style={{
                left: spot.left,
                top: spot.top,
                width: spot.width,
                height: spot.height,
              }}
            >
              {spot.text}
            </p>
          ))}
        </Reveal>

        {/* Below `lg` the callout pills would be tiny type — list them under the picture instead. */}
        <ul className="flex flex-col gap-2 lg:hidden">
          {hotspots.map((spot) => (
            <li
              key={spot.text}
              className="flex items-start gap-3 rounded-lg bg-white px-4 py-3 text-[14px] leading-5 text-ink"
            >
              <span
                aria-hidden="true"
                className="mt-1 size-2.5 shrink-0 rounded-full border-2 border-accent"
              />
              {spot.text}
            </li>
          ))}
        </ul>

        <ul className="grid grid-cols-2 gap-x-6 gap-y-10 lg:flex lg:w-[313px] lg:shrink-0 lg:flex-col lg:gap-[60px]">
          {stats.map((stat, i) => (
            <li key={stat.label}>
              <Reveal delayMs={i * 100}>
                <p className="text-[32px] font-semibold leading-[48px] text-ink lg:mb-[-10px] lg:text-[36px] lg:leading-[56px]">
                  <CountUp value={stat.value} />
                </p>
                <p className="stretch-93 text-[16px] font-bold leading-6 text-ink lg:text-[20px] lg:leading-8">
                  {stat.label}
                </p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
