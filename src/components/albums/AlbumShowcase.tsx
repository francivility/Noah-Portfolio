/**
 * Top 3 Albums — cinematic split-showcase (homepage).
 *
 *  Backdrop  the active album's backdrop photo fills the whole section: cross-fade + a slow
 *            Ken Burns settle, drifting in the direction of travel.
 *  Left      tag, title, factual location + EXIF date range / cameras, "Open Album".
 *            On every change the block re-enters with a staggered slide-and-fade (direction-aware);
 *            title words rise through a mask. Titles only ever break BETWEEN words and are sized
 *            to their container so no word (or single letter) is stranded or clipped.
 *  Right     3D photo-book cover cards; the active one glides forward with a spring.
 *  Bottom    ‹ › buttons (tactile press / hover nudge / pulse) + a rolling 01 —— 03 counter.
 *  Open      the book's cover swings open into the album's full-bleed scrolling gallery.
 *
 * Every line of text comes from the album data or the photos' own EXIF — nothing invented.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { Album } from './PhotoBook';
import { AlbumGallery } from './AlbumGallery';

const SLOTS = 3;
const pad = (n: number) => String(n).padStart(2, '0');

/** approximate width (in em) of a word in the heavy display face — used to fit the longest word */
const wordEm = (w: string) => [...w].reduce((s, c) => s + (/[A-Z]/.test(c) ? 0.76 : /[a-z]/.test(c) ? 0.6 : 0.5) - 0.04, 0.12);

function Clover({ className = '' }: { className?: string }) {
  const leaf =
    'M0 0 C-5.28 -7.92 -20.68 -18.48 -20.68 -31.68 C-20.68 -40.92 -14.96 -44.88 -8.36 -44 C-3.96 -43.56 -1.32 -40.92 0 -36.96 C1.32 -40.92 3.96 -43.56 8.36 -44 C14.96 -44.88 20.68 -40.92 20.68 -31.68 C20.68 -18.48 5.28 -7.92 0 0 Z';
  return (
    <svg viewBox="-50 -50 100 100" className={className} aria-hidden="true" fill="none">
      {[0, 72, 144, 216, 288].map((a) => (
        <path key={a} d={leaf} transform={`rotate(${a})`} stroke="currentColor" strokeWidth="2.4" />
      ))}
    </svg>
  );
}

/** restart a one-shot CSS animation class (button pulse) */
function pulse(el: HTMLElement) {
  el.classList.remove('is-pulse');
  void el.offsetWidth;
  el.classList.add('is-pulse');
}

export default function AlbumShowcase({ albums }: { albums: Album[] }) {
  const featured = albums.slice(0, SLOTS);
  const n = featured.length;
  const [active, setActive] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [open, setOpen] = useState<{ album: Album; origin: HTMLElement } | null>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const cardRow = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const album = featured[active];
  // Backdrops get an image source only when needed: the active one and its neighbours
  // (preloaded once the showcase approaches the screen), so the page never downloads all
  // three full-size photos up front.
  const [loadBd, setLoadBd] = useState<Set<number>>(() => new Set([0]));
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // neighbours are preloaded only once the showcase is actually on screen
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), io.disconnect()), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!near || n < 2) return;
    setLoadBd((prev) => {
      const next = new Set(prev).add(active).add((active + 1) % n).add((active - 1 + n) % n);
      return next.size === prev.size ? prev : next;
    });
  }, [near, active, n]);

  const go = useCallback(
    (d: 1 | -1) => {
      if (n < 2) return;
      setDir(d);
      setActive((i) => (i + d + n) % n);
    },
    [n],
  );
  const pick = (i: number) => {
    if (i === active) return;
    setDir(i > active ? 1 : -1);
    setActive(i);
  };

  const openAlbum = useCallback(() => {
    const el = cards.current[active];
    if (album && el) setOpen({ album, origin: el });
  }, [album, active]);

  // phones / tablets: keep the active card centred in the scrollable card row
  useEffect(() => {
    const row = cardRow.current;
    const el = cards.current[active];
    if (!row || !el) return;
    const centre = () => {
      if (row.scrollWidth <= row.clientWidth + 1) return;
      row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
    };
    // start gliding right away, then settle once the card has finished growing to its full width
    const id = setTimeout(centre, 120);
    const done = (e: TransitionEvent) => e.target === el && e.propertyName === 'width' && centre();
    el.addEventListener('transitionend', done);
    return () => {
      clearTimeout(id);
      el.removeEventListener('transitionend', done);
    };
  }, [active]);

  // keyboard (when the showcase has focus) + swipe
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let x0: number | null = null;
    let y0 = 0;
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      x0 = e.clientX;
      y0 = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (x0 === null) return;
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    el.addEventListener('pointerdown', down, { passive: true });
    el.addEventListener('pointerup', up, { passive: true });
    el.addEventListener('keydown', key);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('keydown', key);
    };
  }, [go]);

  if (!album) return null;
  const cameras = album.cameras ?? [];
  const meta = [album.dateRange, cameras.join(' / ')].filter(Boolean).join('  ·  ');
  const words = album.title.trim().split(/\s+/);
  const fit = Math.max(...words.map(wordEm));
  let s = 0; // stagger index for the details block

  return (
    <section
      ref={root}
      className="sc"
      aria-roledescription="carousel"
      aria-label="Featured albums"
      tabIndex={-1}
      style={{ '--dir': dir } as CSSProperties}
    >
      {/* full-bleed backdrops: cross-fade + Ken Burns settle */}
      <div className="sc-backdrops" aria-hidden="true">
        {featured.map((a, i) => {
          const bd = a.backdrop ?? a.cover;
          const on = loadBd.has(i) || i === active;
          return (
            <img
              key={a.slug}
              src={on ? bd.full : undefined}
              srcSet={on ? `${bd.src} ${bd.srcWidth}w, ${bd.full} ${bd.fullWidth}w` : undefined}
              sizes="100vw"
              alt=""
              decoding="async"
              // first backdrop: the first photo a visitor sees on the page → high priority once requested
              fetchPriority={i === 0 ? 'high' : 'low'}
              loading="lazy"
              className={`sc-bd ${i === active ? 'is-on' : ''}`}
              draggable={false}
            />
          );
        })}
        <span className="sc-vignette" />
        {/* ombré fades: the page dissolves into the photo at the top and back out at the bottom */}
        <span className="sc-fade sc-fade--top" />
        <span className="sc-fade sc-fade--bottom" />
      </div>

      {/* far-left vertical progress line */}
      <div className="sc-progress" aria-hidden="true">
        <span style={{ transform: `scaleY(${(active + 1) / SLOTS})` }} />
      </div>

      <div className="sc-inner">
        {/* left: details */}
        <div className="sc-details">
          <p className="sc-eyebrow">
            <Clover className="size-4" />
            Featured Albums
          </p>
          {/* keyed: the whole block re-enters (staggered) whenever the album changes */}
          <div key={album.slug} aria-live="polite">
            <p className="sc-tag sc-st" style={{ '--s': s++ } as CSSProperties}>
              <span className="sc-dot" />
              {album.category ?? `Album ${pad(active + 1)}`}
              <span className="sc-tag-sep">·</span>
              {album.photos.length} {album.photos.length === 1 ? 'photo' : 'photos'}
            </p>
            <h2 className="sc-title" style={{ '--fit': fit.toFixed(2) } as CSSProperties} aria-label={album.title}>
              {words.map((w, k) => (
                <span key={k}>
                  {k > 0 && ' '}
                  <span className="sc-word" aria-hidden="true">
                    <span style={{ '--k': k } as CSSProperties}>{w}</span>
                  </span>
                </span>
              ))}
            </h2>
            {album.location && (
              <p className="sc-loc sc-st" style={{ '--s': ++s } as CSSProperties}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
                </svg>
                {album.location}
              </p>
            )}
            {meta && (
              <p className="sc-meta sc-st" style={{ '--s': ++s } as CSSProperties}>
                {meta}
              </p>
            )}
            <div className="sc-actions sc-st" style={{ '--s': ++s } as CSSProperties}>
              <button type="button" className="sc-open" onClick={openAlbum} data-press>
                Open Album
                <span className="sc-open-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </button>
              <a href="/albums" className="sc-all" data-press>
                All albums
              </a>
            </div>
          </div>
        </div>

        {/* right: 3D book-cover cards */}
        <div ref={cardRow} className="sc-cards" role="group" aria-label="Choose an album">
          {Array.from({ length: SLOTS }, (_, i) => {
            const a = featured[i];
            if (!a)
              return (
                <div key={`slot-${i}`} className="sc-card sc-slot" aria-hidden="true">
                  <Clover className="sc-slot-ico" />
                </div>
              );
            const isActive = i === active;
            return (
              <button
                key={a.slug}
                ref={(el) => {
                  cards.current[i] = el;
                }}
                type="button"
                className={`sc-card ${isActive ? 'is-active' : ''}`}
                onClick={() => (isActive ? openAlbum() : pick(i))}
                aria-label={isActive ? `Open album ${a.title}` : `Show album ${a.title}`}
                aria-current={isActive ? 'true' : undefined}
              >
                {/* closed photo-book cover: spine edge + title + location/date badge over the front shot */}
                <img src={(a.backdrop ?? a.cover).src} alt="" draggable={false} loading="lazy" decoding="async" />
                <span className="sc-spine" aria-hidden="true" />
                <span className="sc-cover-info">
                  <span className="sc-cover-title">{a.title}</span>
                  {(a.location || a.dateRange) && (
                    <span className="sc-cover-badges">
                      {a.location && <span className="sc-cover-badge">{a.location}</span>}
                      {a.dateRange && <span className="sc-cover-badge">{a.dateRange}</span>}
                    </span>
                  )}
                </span>
                <span className="sc-sheen" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>

      {/* bottom controls */}
      <div className="sc-controls">
        <div className="flex gap-3">
          <button
            type="button"
            className="sc-nav sc-nav--prev"
            onClick={(e) => {
              pulse(e.currentTarget);
              go(-1);
            }}
            disabled={n < 2}
            aria-label="Previous album"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
          <button
            type="button"
            className="sc-nav sc-nav--next"
            onClick={(e) => {
              pulse(e.currentTarget);
              go(1);
            }}
            disabled={n < 2}
            aria-label="Next album"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        </div>
        <p className="sc-counter" aria-label={`Album ${active + 1} of ${SLOTS} featured places`}>
          <span className="sc-counter-now">
            <span key={active} className="sc-roll">
              {pad(active + 1)}
            </span>
          </span>
          <span className="sc-counter-line">
            <span style={{ transform: `scaleX(${(active + 1) / SLOTS})` }} />
          </span>
          <span>{pad(SLOTS)}</span>
        </p>
      </div>

      {open &&
        createPortal(
          <AlbumGallery
            key={open.album.slug}
            album={open.album}
            origin={open.origin}
            flap={
              <>
                <img src={(open.album.backdrop ?? open.album.cover).src} alt="" draggable={false} decoding="async" />
                <span className="ag-flap-spine" />
              </>
            }
            onClosed={() => {
              const el = open.origin;
              setOpen(null);
              requestAnimationFrame(() => el.focus({ preventScroll: true }));
            }}
          />,
          document.body,
        )}
    </section>
  );
}
