/**
 * Album gallery — what opening a 3D book leads to.
 *
 *  Open    the book's cover swings open on its spine (from the card / shelf book that was clicked)
 *          while the gallery sheet grows out of the book to fill the screen.
 *  Gallery a full-bleed vertical scroll of the album's photographs, each shown RAW: whole,
 *          uncropped, unframed, in its original aspect ratio — no borders, folds, text or ornaments
 *          on the photos. Minimal header (title · photo counter · close) sits ABOVE the scroll
 *          area, so it never overlaps a photograph.
 *  Lightbox click a photo → full screen, ← / → / swipe to move, Esc to go back.
 *  Palette its own uniform neutral palette (matte charcoal in dark theme, white in light theme),
 *          identical for every album — no green or yellow UI.
 *
 * Content rule: only the album title, the photos, and EXIF data read from the files are shown.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Album, Photo } from './PhotoBook';

const OPEN_MS = 1000;
const CLOSE_MS = 760;
const pad = (n: number) => String(n).padStart(2, '0');
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
type Lenis = { stop(): void; start(): void };
const lenis = () => (window as unknown as { __lenis?: Lenis }).__lenis;

const srcSet = (p: Photo) => `${p.src} ${p.srcWidth}w, ${p.full} ${p.fullWidth}w`;

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const CLOSE = 'M6 6l12 12M18 6 6 18';
const PREV = 'M15 6l-6 6 6 6';
const NEXT = 'M9 6l6 6-6 6';

/** keep keyboard focus inside a dialog */
function trapTab(e: KeyboardEvent, root: HTMLElement | null) {
  if (e.key !== 'Tab' || !root) return;
  const f = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]'));
  if (!f.length) return;
  const i = f.indexOf(document.activeElement as HTMLElement);
  if (e.shiftKey && i <= 0) {
    e.preventDefault();
    f[f.length - 1].focus();
  } else if (!e.shiftKey && (i === f.length - 1 || i === -1)) {
    e.preventDefault();
    f[0].focus();
  }
}

/* ------------------------------------------------------------------ */
/* Lightbox                                                            */
/* ------------------------------------------------------------------ */
function Lightbox({ album, index, onIndex, onClose }: { album: Album; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const n = album.photos.length;
  const photo = album.photos[index];
  const [dir, setDir] = useState<'next' | 'prev' | 'none'>('none');
  const root = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const go = useCallback(
    (d: number) => {
      const i = index + d;
      if (i < 0 || i >= n) return;
      setDir(d > 0 ? 'next' : 'prev');
      onIndex(i);
    },
    [index, n, onIndex],
  );

  useEffect(() => closeBtn.current?.focus({ preventScroll: true }), []);

  // keys (capture phase, so the gallery underneath doesn't also react)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.stopImmediatePropagation();
        go(1);
      } else if (e.key === 'ArrowLeft') {
        e.stopImmediatePropagation();
        go(-1);
      } else trapTab(e, root.current);
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [go, onClose]);

  // preload neighbours
  useEffect(() => {
    for (const j of [index - 1, index + 1]) {
      const p = album.photos[j];
      if (p) {
        const img = new Image();
        img.sizes = '100vw';
        img.srcset = srcSet(p);
      }
    }
  }, [album, index]);

  // swipe
  const start = useRef<{ x: number; y: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    start.current = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? 1 : -1);
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) onClose(); // swipe down to go back
  };

  return (
    <div ref={root} className="ag-lb" role="dialog" aria-modal="true" aria-label={`${album.title} — photo ${index + 1} of ${n}`}>
      <div className="ag-lb-top">
        <p className="ag-count" aria-live="polite">
          <b>{pad(index + 1)}</b>
          <span className="ag-count-sep" />
          {pad(n)}
        </p>
        <button ref={closeBtn} type="button" className="ag-btn" onClick={onClose} aria-label="Back to the album">
          <Icon d={CLOSE} />
        </button>
      </div>

      <div className="ag-lb-stage" onPointerDown={onDown} onPointerUp={onUp}>
        <img
          key={index}
          className="ag-lb-img"
          data-dir={dir}
          src={photo.full}
          srcSet={srcSet(photo)}
          sizes="100vw"
          width={photo.width}
          height={photo.height}
          alt={photo.alt}
          draggable={false}
          decoding="async"
          fetchPriority="high"
        />
      </div>

      <div className="ag-lb-bar">
        <button type="button" className="ag-btn" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous photo">
          <Icon d={PREV} />
        </button>
        <p className="ag-exif">{photo.exif.join('  ·  ')}</p>
        <button type="button" className="ag-btn" onClick={() => go(1)} disabled={index === n - 1} aria-label="Next photo">
          <Icon d={NEXT} />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Gallery                                                             */
/* ------------------------------------------------------------------ */
type Phase = 'from' | 'opening' | 'open' | 'leave';

export function AlbumGallery({
  album,
  origin,
  flap,
  startIndex = 0,
  onClosed,
}: {
  album: Album;
  /** the 3D book the gallery opens out of (and closes back into) */
  origin: HTMLElement;
  /** what the swinging cover shows — the same face as the book that was clicked */
  flap: ReactNode;
  startIndex?: number;
  onClosed: () => void;
}) {
  const n = album.photos.length;
  const [phase, setPhase] = useState<Phase>('from');
  const [rect, setRect] = useState(() => origin.getBoundingClientRect());
  const [current, setCurrent] = useState(Math.min(Math.max(0, startIndex), n - 1));
  const [lb, setLb] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  const scrollToPhoto = useCallback((i: number, smooth: boolean) => {
    const s = scroller.current;
    const el = items.current[i];
    if (!s || !el) return;
    const top = el.offsetTop - (s.clientHeight - el.offsetHeight) / 2;
    s.scrollTo({ top: Math.max(0, top), behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
  }, []);

  /* open: lock the page, then swing the cover open while the sheet grows out of the book */
  useLayoutEffect(() => {
    lenis()?.stop();
    document.documentElement.classList.add('ag-locked');
    if (startIndex > 0) scrollToPhoto(startIndex, false);
    let r2 = 0;
    const rm = reducedMotion();
    const r1 = requestAnimationFrame(() => (r2 = requestAnimationFrame(() => setPhase('opening'))));
    const t1 = window.setTimeout(() => scroller.current?.focus({ preventScroll: true }), rm ? 0 : OPEN_MS * 0.6);
    const t2 = window.setTimeout(() => setPhase((p) => (p === 'opening' ? 'open' : p)), rm ? 0 : OPEN_MS + 400);
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      clearTimeout(t1);
      clearTimeout(t2);
      document.documentElement.classList.remove('ag-locked');
      lenis()?.start();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* close: sheet shrinks back into the book and the cover swings shut */
  const close = useCallback(() => {
    if (phase === 'leave') return;
    setLb(null);
    setRect(origin.getBoundingClientRect());
    setPhase('leave');
    window.setTimeout(onClosed, reducedMotion() ? 0 : CLOSE_MS);
  }, [phase, origin, onClosed]);

  // which photo is in view → header counter
  useEffect(() => {
    const s = scroller.current;
    if (!s) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const mid = s.getBoundingClientRect().top + s.clientHeight / 2;
      let best = 0;
      let bestD = Infinity;
      items.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      setCurrent(best);
    };
    const onScroll = () => (raf ||= requestAnimationFrame(measure));
    s.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      s.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  // photos ease in as they scroll into view
  useEffect(() => {
    const s = scroller.current;
    if (!s) return;
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }),
      { root: s, rootMargin: '0px 0px -6% 0px', threshold: 0.04 },
    );
    items.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  // gallery keys: Esc closes, ← / → step through photos, Tab stays inside
  useEffect(() => {
    if (lb !== null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const i = Math.min(n - 1, Math.max(0, current + (e.key === 'ArrowRight' ? 1 : -1)));
        scrollToPhoto(i, true);
      } else trapTab(e, root.current);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [lb, close, current, n, scrollToPhoto]);

  const openLightbox = (i: number) => setLb(i);
  // back from the lightbox: land on the photo that was being viewed
  const closeLightbox = useCallback(
    (i: number) => {
      setLb(null);
      requestAnimationFrame(() => {
        scrollToPhoto(i, false);
        items.current[i]?.querySelector<HTMLElement>('.ag-shot')?.focus({ preventScroll: true });
      });
    },
    [scrollToPhoto],
  );

  // geometry for the cover flap and the sheet's starting clip
  const vw = typeof innerWidth === 'number' ? innerWidth : 1200;
  const vh = typeof innerHeight === 'number' ? innerHeight : 800;
  const shut = phase === 'from' || phase === 'leave';
  const clip = shut
    ? `inset(${rect.top}px ${vw - rect.right}px ${vh - rect.bottom}px ${rect.left}px round 10px)`
    : 'inset(0px 0px 0px 0px round 0px)';
  const flapStyle: CSSProperties = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };

  return (
    <div
      ref={root}
      className="ag"
      data-phase={phase}
      role="dialog"
      aria-modal="true"
      aria-label={`${album.title} — album`}
      data-lenis-prevent
    >
      <div className="ag-sheet" style={{ clipPath: clip, WebkitClipPath: clip }}>
        <header className="ag-head">
          <div className="ag-heading">
            <h2 className="ag-title">{album.title}</h2>
            <p className="ag-sub">
              {n} {n === 1 ? 'photograph' : 'photographs'}
            </p>
          </div>
          <p className="ag-count" aria-label={`Photo ${current + 1} of ${n}`}>
            <b>{pad(current + 1)}</b>
            <span className="ag-count-sep" />
            {pad(n)}
          </p>
          <button type="button" className="ag-btn" onClick={close} aria-label="Close album">
            <Icon d={CLOSE} />
          </button>
        </header>

        <div ref={scroller} className="ag-scroll" tabIndex={-1} aria-label={`${album.title} photographs`}>
          <ol className="ag-list">
            {album.photos.map((p, i) => (
              <li
                key={p.src}
                ref={(el) => {
                  items.current[i] = el;
                }}
                className="ag-item"
                style={{ '--ar': `${p.width} / ${p.height}`, '--arn': p.width / p.height, '--i': Math.min(i, 3) } as CSSProperties}
              >
                <button type="button" className="ag-shot" onClick={() => openLightbox(i)} aria-label={`View photo ${i + 1} of ${n} full screen`}>
                  <img
                    src={p.src}
                    srcSet={srcSet(p)}
                    sizes="(min-width: 1700px) 1600px, 100vw"
                    width={p.width}
                    height={p.height}
                    alt={p.alt}
                    // the photo the gallery opens on loads first; everything below the fold waits
                    // until it is about to scroll into view
                    loading={i === startIndex ? 'eager' : 'lazy'}
                    fetchPriority={i === startIndex ? 'high' : 'auto'}
                    decoding="async"
                    draggable={false}
                  />
                </button>
              </li>
            ))}
          </ol>
          <div className="ag-end">
            <button type="button" className="ag-pill" onClick={close}>
              Close album
            </button>
          </div>
        </div>
      </div>

      {/* the book's cover, swinging open on its spine */}
      <div className="ag-flap" style={flapStyle} aria-hidden="true">
        <div className="ag-flap-front">{flap}</div>
        <div className="ag-flap-back" />
      </div>

      {lb !== null && <Lightbox album={album} index={lb} onIndex={setLb} onClose={() => closeLightbox(lb)} />}
    </div>
  );
}
