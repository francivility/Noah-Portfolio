/**
 * Top 3 Albums — cinematic split-showcase (homepage).
 *
 *  Backdrop  the active album's front shot fills the whole section (cross-fades between albums),
 *            with a cool deep-green vignette on the left so the text stays crisp.
 *  Left      category/number tag, big title, factual location + EXIF date range / camera,
 *            an "Open Album" pill, and a thin vertical progress line on the far-left edge.
 *  Right     the 3 featured places as tall rounded cards — the active one enlarged and sharp.
 *            Places reserved for albums that haven't arrived yet show as empty cards (no text).
 *  Bottom    circular ‹ › buttons + a 01 —— 03 counter. Swipe / arrow keys also cycle.
 *  Open      launches the same 3D page-flip book reader used on /albums.
 *
 * Every line of text comes from the album data or the photos' own EXIF — nothing invented.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookViewer, type Album } from './PhotoBook';

const SLOTS = 3;
const pad = (n: number) => String(n).padStart(2, '0');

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

export default function AlbumShowcase({ albums }: { albums: Album[] }) {
  const featured = albums.slice(0, SLOTS);
  const n = featured.length;
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<{ album: Album; origin: HTMLElement } | null>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const root = useRef<HTMLElement>(null);
  const album = featured[active];

  const go = useCallback((d: number) => n > 1 && setActive((i) => (i + d + n) % n), [n]);

  const openAlbum = useCallback(() => {
    const el = cards.current[active];
    if (album && el) setOpen({ album, origin: el });
  }, [album, active]);

  // keyboard (when the showcase has focus) + swipe
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let x0: number | null = null;
    let y0 = 0;
    const inReader = (t: EventTarget | null) => !!(t as Element | null)?.closest?.('.pb-overlay');
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || inReader(e.target)) return;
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
      if (inReader(e.target)) return;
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
  const meta = [album.dateRange, album.cameras?.[0]].filter(Boolean).join('  ·  ');

  return (
    <section ref={root} className="sc" aria-roledescription="carousel" aria-label="Featured albums" tabIndex={-1}>
      {/* full-bleed backdrops (cross-fade) */}
      <div className="sc-backdrops" aria-hidden="true">
        {featured.map((a, i) => (
          <img
            key={a.slug}
            src={(a.backdrop ?? a.cover).full}
            srcSet={`${(a.backdrop ?? a.cover).src} 1400w, ${(a.backdrop ?? a.cover).full} 2400w`}
            sizes="100vw"
            alt=""
            decoding="async"
            className={`sc-bd ${i === active ? 'is-on' : ''}`}
            draggable={false}
            loading={i === 0 ? 'eager' : 'lazy'}
          />
        ))}
        <span className="sc-vignette" />
      </div>

      {/* far-left vertical progress line */}
      <div className="sc-progress" aria-hidden="true">
        <span style={{ height: `${((active + 1) / SLOTS) * 100}%` }} />
      </div>

      <div className="sc-inner">
        {/* left: details */}
        <div className="sc-details" key={album.slug} aria-live="polite">
          <p className="sc-eyebrow">
            <Clover className="size-4" />
            Featured Albums
          </p>
          <p className="sc-tag">
            <span className="sc-dot" />
            {album.category ?? `Album ${pad(active + 1)}`}
            <span className="sc-tag-sep">·</span>
            {album.photos.length} photos
          </p>
          <h2 className="sc-title">{album.title}</h2>
          {album.location && (
            <p className="sc-loc">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
              </svg>
              {album.location}
            </p>
          )}
          {meta && <p className="sc-meta">{meta}</p>}
          <div className="sc-actions">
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

        {/* right: 3 cards */}
        <div className="sc-cards" role="group" aria-label="Choose an album">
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
                onClick={() => (isActive ? openAlbum() : setActive(i))}
                aria-label={isActive ? `Open album ${a.title}` : `Show album ${a.title}`}
                aria-current={isActive ? 'true' : undefined}
              >
                {/* closed photo-book cover: spine edge + title + location/date badge over the front shot */}
                <img src={(a.backdrop ?? a.cover).src} alt="" draggable={false} />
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
              </button>
            );
          })}
        </div>
      </div>

      {/* bottom controls */}
      <div className="sc-controls">
        <div className="flex gap-3">
          <button type="button" className="sc-nav" onClick={() => go(-1)} disabled={n < 2} aria-label="Previous album" data-press>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
          <button type="button" className="sc-nav" onClick={() => go(1)} disabled={n < 2} aria-label="Next album" data-press>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        </div>
        <p className="sc-counter" aria-label={`Album ${active + 1} of ${SLOTS} featured places`}>
          <span className="sc-counter-now">{pad(active + 1)}</span>
          <span className="sc-counter-line" />
          <span>{pad(SLOTS)}</span>
        </p>
      </div>

      {open &&
        createPortal(
        <BookViewer
          key={open.album.slug}
          album={open.album}
          origin={open.origin}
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
