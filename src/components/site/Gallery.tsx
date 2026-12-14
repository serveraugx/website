'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Expand, Pause, Play, X } from 'lucide-react';
import type { GalleryImage } from '@/lib/gallery';
import { cn } from '@/utils/helpers';

const INTERVAL = 5000;

export interface GalleryLabels {
  gallery: string;
  previous: string;
  next: string;
  play: string;
  pause: string;
  fullscreen: string;
  close: string;
  photo: string; // "Photo"
  of: string; // "of"
}

/**
 * Photo slideshow for articles: cross-fading slides with autoplay, arrows, thumbnails,
 * swipe, keyboard control and a full-screen view. Autoplay is off for visitors who
 * prefer reduced motion, and pauses on hover, focus and when the tab is hidden.
 */
export default function Gallery({
  images,
  labels,
  caption,
}: {
  images: GalleryImage[];
  labels: GalleryLabels;
  caption?: string;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [lightbox, setLightbox] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [visible, setVisible] = useState(true);
  // Slides are mounted once they are near the current one, then kept (no reloading).
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([0, 1, images.length - 1]));
  const thumbsRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  const count = images.length;

  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);
  const next = useCallback(() => go(index + 1), [go, index]);
  const prev = useCallback(() => go(index - 1), [go, index]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    if (mq.matches) setPlaying(false);
    const onVis = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Preload neighbours of the current slide.
  useEffect(() => {
    setMounted((m) => {
      const want = [index, (index + 1) % count, (index - 1 + count) % count];
      if (want.every((i) => m.has(i))) return m;
      const nextSet = new Set(m);
      want.forEach((i) => nextSet.add(i));
      return nextSet;
    });
    // Keep the active thumbnail in view (without scrolling the whole page).
    const strip = thumbsRef.current;
    const thumb = strip?.children[index] as HTMLElement | undefined;
    if (strip && thumb) strip.scrollTo({ left: thumb.offsetLeft - strip.clientWidth / 2 + thumb.clientWidth / 2, behavior: 'smooth' });
  }, [index, count]);

  const autoplay = playing && !hovered && !focused && !lightbox && visible && count > 1;
  useEffect(() => {
    if (!autoplay) return;
    const t = setTimeout(next, INTERVAL);
    return () => clearTimeout(t);
  }, [autoplay, next, index]);

  // Full-screen view: keyboard + no page scrolling behind it.
  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(false);
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [lightbox, next, prev]);

  const onTouchStart = (e: React.TouchEvent) => (touchX.current = e.touches[0].clientX);
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
    touchX.current = null;
  };

  const counter = `${labels.photo} ${index + 1} ${labels.of} ${count}`;
  const navBtn = 'flex h-11 w-11 items-center justify-center bg-brand text-white transition hover:bg-brand-dark focus-visible:outline-white';

  return (
    <section
      aria-roledescription="carousel"
      aria-label={labels.gallery}
      className="mb-8"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setFocused(false)}
      onKeyDown={(e) => {
        if (lightbox) return;
        if (e.key === 'ArrowRight') next();
        if (e.key === 'ArrowLeft') prev();
      }}
    >
      {/* Stage */}
      <div className="relative aspect-[3/2] overflow-hidden bg-ink-strong" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {images.map((img, i) => {
          const active = i === index;
          return (
            <div
              key={img.src}
              aria-roledescription="slide"
              aria-label={`${i + 1} ${labels.of} ${count}`}
              aria-hidden={!active}
              className={cn('absolute inset-0 transition-opacity duration-700 ease-in-out', active ? 'z-[1] opacity-100' : 'opacity-0')}
            >
              {mounted.has(i) && (
                <>
                  {/* Blurred copy fills the frame behind portrait / odd-sized photos. */}
                  <Image src={img.src} alt="" fill sizes="64px" className="scale-110 object-cover opacity-40 blur-2xl" aria-hidden />
                  <Image
                    src={img.src}
                    alt={img.alt}
                    fill
                    priority={i === 0}
                    sizes="(min-width: 1025px) 768px, 100vw"
                    className={cn(
                      'object-contain transition-transform duration-[6000ms] ease-out',
                      // Gentle zoom while a slide is shown ("Ken Burns"); skipped for reduced motion.
                      active && !reducedMotion ? 'scale-[1.04]' : 'scale-100',
                    )}
                  />
                </>
              )}
            </div>
          );
        })}

        {count > 1 && (
          <>
            <button type="button" onClick={prev} aria-label={labels.previous} className={cn(navBtn, 'absolute left-0 top-1/2 z-[2] -translate-y-1/2')}>
              <ChevronLeft className="h-6 w-6" aria-hidden />
            </button>
            <button type="button" onClick={next} aria-label={labels.next} className={cn(navBtn, 'absolute right-0 top-1/2 z-[2] -translate-y-1/2')}>
              <ChevronRight className="h-6 w-6" aria-hidden />
            </button>
          </>
        )}

        {/* Bottom bar: counter, play/pause, full screen */}
        <div className="absolute inset-x-0 bottom-0 z-[2] flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-8 text-sm text-white">
          <span aria-live={autoplay ? 'off' : 'polite'} className="tabular-nums">
            {index + 1} / {count}
          </span>
          <div className="flex items-center gap-1">
            {count > 1 && !reducedMotion && (
              <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? labels.pause : labels.play} className="p-2 hover:text-brand-light">
                {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
              </button>
            )}
            <button type="button" onClick={() => setLightbox(true)} aria-label={labels.fullscreen} className="p-2 hover:text-brand-light">
              <Expand className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        {/* Autoplay progress line */}
        {autoplay && (
          <span
            key={index}
            aria-hidden
            className="absolute bottom-0 left-0 z-[3] h-1 bg-brand"
            style={{ animation: `gallery-progress ${INTERVAL}ms linear forwards` }}
          />
        )}
      </div>

      {/* TU Dortmund style white caption bar below stage */}
      {(images[index]?.alt || caption) && (
        <div className="mt-[2px] bg-surface px-3 py-2.5 text-sm text-ink-strong">
          {images[index]?.alt || caption}
        </div>
      )}

      {/* Thumbnails */}
      {count > 1 && (
        <div ref={thumbsRef} className="mt-2 flex gap-2 overflow-x-auto pb-1" role="group" aria-label={labels.gallery}>
          {images.map((img, i) => (
            <button
              key={img.src}
              type="button"
              onClick={() => go(i)}
              aria-label={`${labels.photo} ${i + 1} ${labels.of} ${count}`}
              aria-current={i === index}
              className={cn(
                'relative h-14 w-20 shrink-0 overflow-hidden border-2 transition',
                i === index ? 'border-brand' : 'border-transparent opacity-60 hover:opacity-100',
              )}
            >
              <Image src={img.src} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Full-screen view */}
      {lightbox && (
        <div role="dialog" aria-modal="true" aria-label={counter} className="fixed inset-0 z-[70] flex items-center justify-center bg-black/95" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <div className="relative h-[85vh] w-[92vw]">
            <Image src={images[index].src} alt={images[index].alt} fill sizes="92vw" className="object-contain" priority />
          </div>
          <p className="absolute left-4 top-4 text-sm text-white tabular-nums">{index + 1} / {count}</p>
          <button type="button" onClick={() => setLightbox(false)} aria-label={labels.close} className="absolute right-3 top-3 p-2 text-white hover:text-brand-light" autoFocus>
            <X className="h-7 w-7" aria-hidden />
          </button>
          {count > 1 && (
            <>
              <button type="button" onClick={prev} aria-label={labels.previous} className={cn(navBtn, 'absolute left-3 top-1/2 -translate-y-1/2')}>
                <ChevronLeft className="h-6 w-6" aria-hidden />
              </button>
              <button type="button" onClick={next} aria-label={labels.next} className={cn(navBtn, 'absolute right-3 top-1/2 -translate-y-1/2')}>
                <ChevronRight className="h-6 w-6" aria-hidden />
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
