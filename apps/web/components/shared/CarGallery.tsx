'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import Image from 'next/image';
import type { CarImage, ImageAlbum } from '@/lib/types/car';
import { useMessages } from '@/components/shared/LocaleProvider';
import { interpolate } from '@/lib/messages';
import { ImageLightbox } from '@/components/shared/ImageLightbox';

const ALBUM_ORDER: ImageAlbum[] = ['EXTERIOR', 'INTERIOR', 'DETAILS', 'VIDEO'];

/**
 * China/USA car-detail S3.2 — image tabs (Exterior / Interior /
 * Details / Video) with a horizontally-scrollable thumbnail strip, per
 * `references/pages.md` and Figma node 102:485/102:487 — a white pill filter
 * bar (active = solid `neutral-700`, not the darker fill used elsewhere on
 * the page) and a thumbnail row where the current image gets a solid border
 * rather than a dimmed/highlighted opacity treatment; a right-edge fade +
 * arrow (node 102:505/102:189) hints there's more to scroll to when the
 * strip overflows. `colorImageUrl` is the order-only `ColorPicker`'s current
 * selection: it takes over the hero image until the visitor deliberately
 * picks a tab/thumbnail, at which point manual browsing wins.
 */
export function CarGallery({
  images,
  colorImageUrl,
  alt,
}: {
  images: CarImage[];
  colorImageUrl?: string | null;
  alt: string;
}) {
  const t = useMessages().common.carDetail.gallery;
  const ALBUM_LABELS: Partial<Record<ImageAlbum, string>> = {
    EXTERIOR: t.exterior,
    INTERIOR: t.interior,
    DETAILS: t.details,
    VIDEO: t.video,
  };

  // Figma 474:3081 always draws all four tabs; one with no media is shown dimmed and cannot be opened.
  const albums = ALBUM_ORDER;
  const filledAlbums = useMemo(
    () => ALBUM_ORDER.filter((album) => images.some((image) => image.album === album)),
    [images],
  );

  const [selectedAlbum, setSelectedAlbum] = useState<ImageAlbum | undefined>(filledAlbums[0]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [manualOverride, setManualOverride] = useState(false);
  const [canScrollMore, setCanScrollMore] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);

  const albumImages = useMemo(
    () => images.filter((image) => image.album === selectedAlbum),
    [images, selectedAlbum],
  );
  const activeImage = albumImages[activeIndex] ?? albumImages[0];

  function updateScrollAffordance() {
    const node = stripRef.current;
    if (!node) return;
    setCanScrollMore(node.scrollWidth - node.scrollLeft - node.clientWidth > 4);
  }

  useEffect(() => {
    updateScrollAffordance();
  }, [albumImages.length]);

  function selectAlbum(album: ImageAlbum) {
    setSelectedAlbum(album);
    setActiveIndex(0);
    setManualOverride(true);
  }

  function selectThumbnail(index: number) {
    setActiveIndex(index);
    setManualOverride(true);
  }

  function step(delta: number) {
    if (albumImages.length < 2) return;
    setActiveIndex((current) => (current + delta + albumImages.length) % albumImages.length);
    setManualOverride(true);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    }
  }

  // Keep the thumbnail of the current image in view when the arrows (or keys) move past the visible strip.
  useEffect(() => {
    const strip = stripRef.current;
    const thumb = strip?.children[activeIndex] as HTMLElement | undefined;
    if (!strip || !thumb) return;
    const left = thumb.offsetLeft - strip.offsetLeft;
    if (
      left < strip.scrollLeft ||
      left + thumb.offsetWidth > strip.scrollLeft + strip.clientWidth
    ) {
      strip.scrollTo({
        left: left - (strip.clientWidth - thumb.offsetWidth) / 2,
        behavior: 'smooth',
      });
    }
  }, [activeIndex, selectedAlbum]);

  function scrollStripRight() {
    stripRef.current?.scrollBy({ left: 166, behavior: 'smooth' });
  }

  const showColorOverride = Boolean(colorImageUrl) && !manualOverride;
  const isVideo = selectedAlbum === 'VIDEO' && !showColorOverride;
  const albumName = selectedAlbum ? ALBUM_LABELS[selectedAlbum] : undefined;
  const itemLabel = (index: number) =>
    interpolate(selectedAlbum === 'VIDEO' ? t.videoLabel : t.photoLabel, { n: String(index + 1) });

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={t.region}
      onKeyDown={onKeyDown}
      className="flex flex-col gap-6"
    >
      <div className="relative aspect-[1920/1080] w-full overflow-hidden rounded-xl bg-neutral-800">
        {showColorOverride ? (
          <Image src={colorImageUrl!} alt={alt} fill sizes="850px" className="object-cover" />
        ) : isVideo && activeImage ? (
          <video
            src={activeImage.url}
            controls
            playsInline
            className="h-full w-full object-cover"
          />
        ) : activeImage ? (
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            aria-label={t.zoom}
            className="absolute inset-0 cursor-zoom-in"
          >
            <Image
              src={activeImage.url}
              alt={`${alt} — ${albumName ?? ''} ${activeIndex + 1}`.replace(/\s+/g, ' ').trim()}
              fill
              priority
              sizes="(min-width: 1024px) 850px, 100vw"
              className="object-cover"
            />
          </button>
        ) : (
          <div
            className="h-full w-full bg-gradient-to-br from-ink via-surface to-muted/60"
            aria-hidden="true"
          />
        )}

        {albumImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label={t.previous}
              className="absolute left-3 top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-neutral-800 shadow-card transition-colors duration-standard hover:bg-white lg:left-4 lg:size-12"
            >
              <ChevronGlyph direction="left" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label={t.next}
              className="absolute right-3 top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-neutral-800 shadow-card transition-colors duration-standard hover:bg-white lg:right-4 lg:size-12"
            >
              <ChevronGlyph direction="right" />
            </button>
          </>
        )}
      </div>

      {zoomOpen && activeImage && !isVideo && (
        <ImageLightbox
          images={albumImages}
          index={Math.max(0, albumImages.indexOf(activeImage))}
          alt={alt}
          onIndexChange={(next) => {
            setActiveIndex(next);
            setManualOverride(true);
          }}
          onClose={() => setZoomOpen(false)}
        />
      )}

      <div className="flex flex-col gap-6">
        {
          <div
            role="tablist"
            aria-label={t.albums}
            className="flex w-fit max-w-full items-center gap-3 flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0 [&>*]:whitespace-nowrap rounded-pill bg-white px-4 py-3"
          >
            {albums.map((album) => (
              <button
                key={album}
                type="button"
                role="tab"
                aria-selected={selectedAlbum === album && !showColorOverride}
                aria-label={`${ALBUM_LABELS[album]} (${images.filter((image) => image.album === album).length})`}
                disabled={!filledAlbums.includes(album)}
                onClick={() => selectAlbum(album)}
                className={`rounded-[52px] min-h-11 px-4 py-2 text-[16px] leading-[24px] lg:min-h-10 transition-colors duration-standard ${
                  selectedAlbum === album && !showColorOverride
                    ? 'bg-neutral-700 font-medium text-white'
                    : 'text-neutral-800 hover:bg-neutral-50 disabled:opacity-40 disabled:hover:bg-transparent'
                }`}
              >
                {ALBUM_LABELS[album]}
              </button>
            ))}
          </div>
        }

        {albumImages.length > 0 && selectedAlbum !== 'VIDEO' && (
          <div className="relative">
            <div
              ref={stripRef}
              onScroll={updateScrollAffordance}
              className="flex h-[70px] items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:h-[86px] lg:gap-3"
            >
              {albumImages.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => selectThumbnail(index)}
                  aria-label={`${albumName ?? ''} ${itemLabel(index)}`.trim()}
                  aria-current={!showColorOverride && index === activeIndex ? 'true' : undefined}
                  className={`relative h-[62px] w-[110px] shrink-0 overflow-hidden rounded-[12px] bg-neutral-800 lg:h-[86px] lg:w-[154px] lg:rounded-[16px] ${
                    !showColorOverride && index === activeIndex
                      ? 'border-[3px] border-neutral-900'
                      : ''
                  }`}
                >
                  <Image src={image.url} alt="" fill sizes="170px" className="object-cover" />
                </button>
              ))}
            </div>
            {canScrollMore && (
              <button
                type="button"
                onClick={scrollStripRight}
                aria-label={t.scrollThumbnails}
                className="absolute right-0 top-0 hidden h-[86px] w-[170px] items-center justify-center bg-gradient-to-r from-surface-light/0 to-surface-light to-[91%] lg:flex"
              >
                <span className="flex size-6 items-center justify-center rounded-full bg-white text-neutral-800 shadow-card">
                  <ArrowRightGlyph />
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ChevronGlyph({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d={direction === 'left' ? 'M10 4L6 8l4 4' : 'M6 4l4 4-4 4'}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowRightGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M6 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
