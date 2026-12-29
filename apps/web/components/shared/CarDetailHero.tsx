'use client';

import { useState } from 'react';
import { useLeadWidgets } from '@/components/shared/LeadWidgetProvider';
import { CarGallery } from '@/components/shared/CarGallery';
import { CarSpecs } from '@/components/shared/CarSpecs';
import { BuyWithLoan } from '@/components/shared/BuyWithLoan';
import type { Car } from '@/lib/types/car';
import { carHref, formatUsd } from '@/lib/types/car';
import { arrivalDateFromEta } from '@/lib/arrival';
import { auctionViewLink, carPopupRef } from '@/lib/auctionLink';
import type { Bank } from '@/lib/banks';
import { useCompare } from '@/components/shared/CompareProvider';
import { useMessages } from '@/components/shared/LocaleProvider';

/**
 * China/USA car-detail S3.1–3.3 + 3.6b: the name/price title bar with the
 * two CTAs, the image gallery, the order-only colour picker (only
 * `ON_ORDER` cars carry meaningful `car.colors` — an in-stock car is one
 * specific physical car in one specific colour, per
 * `apps/api/prisma/schema.prisma`'s `colors` comment — a condition check,
 * not an origin check, so it applies to either) and the compact
 * `BuyWithLoan` bank grid. One client component because the colour picker,
 * gallery and both CTAs all share the same `selectedColor` state. Pixel-
 * matched to Figma node 102:476 (file 9Lq4XpWusTJj1VnM6laAZr):
 * - the title bar is a plain white pill, not `sticky` — it scrolls away with
 *   the rest of the hero like everything else on the page;
 * - neither a condition nor a delivery-ETA badge sits next to the price here
 *   — both already live in the spec table below, and this frame doesn't
 *   repeat them;
 * - the gallery+specs block sits on its own slightly-off-white backdrop,
 *   not the page's plain background.
 *
 * Moved here from `components/china/` once `/usa/available/[slug]` and
 * `/usa/auctions/[slug]` started reusing it verbatim — it was already
 * fully origin-agnostic (no China-specific branching anywhere in this
 * file), just living under the wrong directory and reading its copy from
 * `china.detail`; that copy is generic UI labels (not China-specific
 * wording), now under the shared `common.carDetail` namespace instead.
 */
export function CarDetailHero({
  car,
  banks,
  variant = 'default',
}: {
  car: Car;
  banks: Bank[];
  /**
   * `auction`: the USA auction page's own bar (Figma "USA Inner" 282:1599): a 36px Semibold name, a 24px
   * Regular price 38px after it, and two buttons — contact the team, and watch the auction online.
   */
  variant?: 'default' | 'auction';
}) {
  const t = useMessages().common.carDetail;
  const auctionT = t.auctionFollowAlong;
  const { openUniversal, openUsaAuctionPopup } = useLeadWidgets();
  const { openPicker } = useCompare();
  const viewLink = variant === 'auction' ? auctionViewLink(car) : null;
  const [selectedColor, setSelectedColor] = useState<string | undefined>();

  const isOnRoad = car.condition === 'ON_ROAD';
  const colors = car.condition === 'ON_ORDER' ? car.colors : [];
  const selectedColorImage = colors.find((c) => c.name === selectedColor)?.imageUrl ?? null;

  const carContext = {
    id: car.id,
    name: `${car.make} ${car.model}`,
    vin: car.vin ?? undefined,
    lot: car.lotNumber ?? undefined,
    price: formatUsd(car.price),
    image: car.images[0]?.url ?? undefined,
    url: carHref(car),
    colors: colors.map((c) => c.name),
  };

  return (
    <div className="flex flex-col gap-9">
      {/* Pinned under the floating header while the page scrolls (Figma: sticky). */}
      <div className="z-30 flex flex-col gap-3 rounded-xl bg-white px-4 py-3 sm:px-6 lg:sticky lg:top-[104px] lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        {variant === 'auction' ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 lg:gap-x-[38px] lg:whitespace-nowrap">
            <h1 className="font-display text-[28px] font-semibold uppercase tracking-[-0.04em] leading-10 text-neutral-900 sm:text-[36px] sm:leading-[56px]">
              {car.make} {car.model}
            </h1>
            <p className="font-display text-[24px] font-normal leading-9 tracking-[-0.05em] tabular-nums text-neutral-900">
              {formatUsd(car.price)}
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 lg:gap-x-[38px] lg:whitespace-nowrap">
            <h1 className="font-display text-[28px] font-semibold uppercase tracking-[-0.04em] leading-10 text-neutral-900 sm:text-[36px] sm:leading-[56px]">
              {car.make} {car.model}
            </h1>
            <p className="font-display text-[24px] font-normal leading-9 tracking-[-0.05em] tabular-nums text-neutral-900">
              {formatUsd(car.price)}
            </p>
          </div>
        )}

        {variant === 'auction' ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                openUsaAuctionPopup({
                  sourceCta: 'usa-auction-detail-hero',
                  carRef: carPopupRef(car),
                })
              }
              className="inline-flex h-12 items-center gap-1 rounded-pill bg-neutral-50 px-6 text-[14px] leading-[18px] text-neutral-900 transition-colors duration-standard hover:bg-neutral-100"
            >
              {auctionT.contactCta}
              <ArrowGlyph />
            </button>
            {viewLink && (
              <a
                href={viewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-1 rounded-pill bg-accent px-6 text-[14px] leading-[18px] text-neutral-900 transition-colors duration-standard hover:bg-accent-600"
              >
                {auctionT.viewOnlineCta}
                <ArrowGlyph />
              </a>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#loan-calculator"
              className="inline-flex h-12 items-center justify-center gap-1 rounded-pill bg-neutral-50 px-6 lg:w-[297px] text-[14px] text-neutral-900 transition-colors duration-standard hover:bg-neutral-100"
            >
              {t.ctaLoan}
              <ArrowGlyph />
            </a>
            {isOnRoad && (
              <button
                type="button"
                onClick={() =>
                  openUniversal({
                    sourceCta: 'car-detail-reserve-before-arrival',
                    // Vehicle data + VIN/lot ride in `carContext`; the arrival
                    // day is computed now (today + this car's delivery ETA).
                    car: { ...carContext, arrivalDate: arrivalDateFromEta(car.deliveryEtaDays) },
                  })
                }
                className="inline-flex h-12 items-center gap-1 rounded-pill bg-accent px-6 text-[14px] text-neutral-900 transition-colors duration-standard hover:bg-accent-600"
              >
                {t.ctaReserve}
                <ArrowGlyph />
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                openUniversal({ sourceCta: 'car-detail-per-car-offer', car: carContext })
              }
              className={`inline-flex h-12 items-center justify-center gap-1 rounded-pill px-6 text-[14px] text-neutral-900 transition-colors duration-standard lg:w-[245px] ${
                isOnRoad ? 'bg-neutral-50 hover:bg-neutral-100' : 'bg-accent hover:bg-accent-600'
              }`}
            >
              {t.ctaOffer}
              <ArrowGlyph />
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-6 bg-surface-light py-12 lg:flex-row lg:items-start">
        <div className="min-w-0 lg:sticky lg:top-[200px] lg:flex-[850] lg:self-start">
          <CarGallery
            images={car.images}
            colorImageUrl={selectedColorImage}
            alt={`${car.make} ${car.model}`}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-9 lg:flex-[471]">
          <CarSpecs car={car} />

          {colors.length > 0 && (
            <div className="flex flex-col gap-4">
              <h2 className="font-display text-[20px] font-bold leading-[32px] text-neutral-800">
                {t.colorPicker.heading}
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                {colors.map((color, colorIndex) => (
                  <button
                    key={color.name}
                    type="button"
                    aria-label={color.name}
                    aria-pressed={selectedColor === color.name}
                    onClick={() =>
                      setSelectedColor((current) =>
                        current === color.name ? undefined : color.name,
                      )
                    }
                    className={`size-12 rounded-md transition-colors duration-standard ${
                      selectedColor === color.name ||
                      (selectedColor === undefined && colorIndex === 0)
                        ? 'border-2 border-neutral-800'
                        : isPaleColor(color.hex)
                          ? 'border border-neutral-500'
                          : 'border-2 border-transparent'
                    }`}
                    style={{ backgroundColor: color.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {car.origin !== 'USA' && <BuyWithLoan banks={banks} car={carContext} />}

          {/* Figma 492:9897: a gold «Համեմատել այլ մոդելի հետ» pill centred under the banks (on every car page, so the comparison is reachable) — opens the compare picker with this car as the first pick. */}
          <button
            type="button"
            onClick={() =>
              openPicker({
                id: car.id,
                slug: car.slug,
                make: car.make,
                model: car.model,
                year: car.year,
                imageUrl: car.images[0]?.url,
                origin: car.origin,
                condition: car.condition,
              })
            }
            className="mx-auto mt-9 inline-flex h-[60px] items-center justify-center rounded-pill bg-accent px-6 text-[16px] font-semibold leading-6 text-ink transition-colors duration-standard hover:bg-accent-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {t.compareOther}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Near-white swatches need a hairline border to stay visible against a light backdrop. */
function isPaleColor(hex: string): boolean {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return false;
  const value = parseInt(match[1], 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  // Perceptual luminance; matches how a human eye picks "too pale to see" over raw averaging.
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 230;
}

function ArrowGlyph() {
  return (
    <span className="flex size-5 items-center justify-center" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
        <path
          d="M4 12 12 4M12 4H5M12 4v7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
