/**
 * Interactive 3D photo books (CSS 3D — GPU-composited, smooth on phones).
 *
 * Shelf   — each album is a closed hardcover (cover, spine, page block) that tilts toward the
 *           mouse / finger. Empty "slots" can be reserved for albums that haven't arrived yet.
 * Viewer  — click/tap → the book flies to centre (FLIP) and the cover swings open.
 *   desktop / landscape tablet: every photo fills the ENTIRE two-page spread (it is split across
 *           the left and right page, so turning a leaf turns half of the picture — like a real
 *           lay-flat photo book).
 *   phones / portrait tablets: every photo fills the entire page; the book slides/turns so the
 *           current page is centred.
 *   Photos are shown RAW: whole, uncropped, with no frames or overlays, on a neutral page. The
 *   reader has its own uniform black/white palette (identical for every album). Leaves are split into
 *   a hinge half and an outer half that bends mid-turn for a realistic page-flip, and a crease
 *   shadow runs down the spine. Navigate with ←/→, swipe, tap a side, or the buttons. Esc / ✕ closes.
 *
 * Content rule: only the album title, the photos and EXIF data from the files are displayed.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

export interface Photo {
  src: string;
  full: string;
  tiny: string;
  width: number;
  height: number;
  alt: string;
  exif: string[];
  taken?: string;
  camera?: string;
}
export interface Album {
  slug: string;
  title: string;
  cover: Photo;
  photos: Photo[];
  backdrop?: Photo;
  location?: string;
  category?: string;
  dateRange?: string;
  cameras?: string[];
}

type Face =
  | { kind: 'cover' }
  | { kind: 'photo'; i: number; half: 'L' | 'R' | 'full' }
  | { kind: 'end' }
  | { kind: 'backCover' };

const FLIP_MS = 1000;
const MOVE_MS = 750;
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** spread mode: leaf0 = cover|P1L, leaf j = PjR|P(j+1)L, leaf n = PnR|backCover */
function spreadFaces(n: number): Face[] {
  const f: Face[] = [{ kind: 'cover' }, { kind: 'photo', i: 0, half: 'L' }];
  for (let j = 0; j < n - 1; j++) f.push({ kind: 'photo', i: j, half: 'R' }, { kind: 'photo', i: j + 1, half: 'L' });
  f.push({ kind: 'photo', i: n - 1, half: 'R' }, { kind: 'backCover' });
  return f;
}
/** page mode: cover, P1 … Pn (one per page, alternating back/front), back cover */
function pageFaces(n: number): Face[] {
  const f: Face[] = [{ kind: 'cover' }];
  for (let i = 0; i < n; i++) f.push({ kind: 'photo', i, half: 'full' });
  if (f.length % 2 === 0) f.push({ kind: 'end' });
  f.push({ kind: 'backCover' });
  return f;
}

/* ------------------------------------------------------------------ */
/* Decorative pieces                                                   */
/* ------------------------------------------------------------------ */
const LEAF =
  'M0 0 C-5.28 -7.92 -20.68 -18.48 -20.68 -31.68 C-20.68 -40.92 -14.96 -44.88 -8.36 -44 C-3.96 -43.56 -1.32 -40.92 0 -36.96 C1.32 -40.92 3.96 -43.56 8.36 -44 C14.96 -44.88 20.68 -40.92 20.68 -31.68 C20.68 -18.48 5.28 -7.92 0 0 Z';

function CloverGlyph({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-50 -50 100 100" className={className} aria-hidden="true" fill="none">
      {[0, 72, 144, 216, 288].map((a) => (
        <path key={a} d={LEAF} transform={`rotate(${a})`} stroke="currentColor" strokeWidth="2.2" />
      ))}
      <circle r="3" fill="currentColor" />
    </svg>
  );
}

function Corner({ pos }: { pos: 'tl' | 'tr' | 'bl' | 'br' }) {
  return (
    <svg className={`pb-corner pb-corner-${pos}`} viewBox="0 0 80 80" aria-hidden="true" fill="none">
      <path className="g" d="M34 11 C44 11 48 5 57 6 C64 7 64 14 58 15 C54 16 52 12 55 10" />
      <path className="g" d="M11 34 C11 44 5 48 6 57 C7 64 14 64 15 58 C16 54 12 52 10 55" />
      <path className="g t" d="M30 18 C40 18 44 14 50 15" />
      <path className="g t" d="M18 30 C18 40 14 44 15 50" />
      <circle className="d" cx="66" cy="9" r="1.6" />
      <circle className="d" cx="9" cy="66" r="1.6" />
      <g transform="translate(19 19) scale(0.3)">
        {[0, 72, 144, 216, 288].map((a) => (
          <path key={a} className="l" d={LEAF} transform={`rotate(${a})`} />
        ))}
        <circle r="4.5" className="d" />
      </g>
    </svg>
  );
}

/** Light-green double rule + clover flourishes for book COVERS only (never on photographs). */
function Ornate({ className = '' }: { className?: string }) {
  return (
    <div className={`pb-ornate ${className}`} aria-hidden="true">
      <span className="pb-rule" />
      <span className="pb-rule pb-rule--inner" />
      <Corner pos="tl" />
      <Corner pos="tr" />
      <Corner pos="bl" />
      <Corner pos="br" />
    </div>
  );
}

function CoverArt({ album }: { album: Album }) {
  const ratio = album.cover.width / album.cover.height;
  return (
    <div className="pb-cloth relative flex h-full w-full flex-col items-center gap-[5%] px-[11%] pt-[9%] pb-[8%]">
      {/* the photo window shrinks to the space left, so the cover works on landscape and portrait books */}
      <div className="pb-window relative min-h-0 w-full shrink overflow-hidden" style={{ aspectRatio: String(Math.max(0.75, Math.min(ratio, 2))) }}>
        <img src={album.cover.src} alt="" className="h-full w-full object-cover" draggable={false} />
      </div>
      <div className="mt-auto flex shrink-0 flex-col items-center gap-2">
        <CloverGlyph className="pb-foil size-[clamp(20px,13%,38px)]" />
        <p className="pb-foil text-center text-[clamp(0.6rem,4.2cqw,0.95rem)] font-semibold tracking-[0.32em]">{album.title}</p>
      </div>
      <Ornate className="pb-ornate--cover" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shelf                                                               */
/* ------------------------------------------------------------------ */
function ShelfBook({ album, hidden, onOpen }: { album: Album; hidden: boolean; onOpen: (el: HTMLElement) => void }) {
  const body = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);

  const onMove = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    body.current?.style.setProperty('--ry', `${(22 - px * 34).toFixed(1)}deg`);
    body.current?.style.setProperty('--rx', `${(py * -14).toFixed(1)}deg`);
  };
  const reset = () => {
    body.current?.style.setProperty('--ry', '22deg');
    body.current?.style.setProperty('--rx', '4deg');
  };

  return (
    <li className="flex flex-col items-center" data-book={album.slug}>
      <button
        type="button"
        className="shelf-book group"
        aria-label={`Open album ${album.title}`}
        onPointerMove={onMove}
        onPointerLeave={reset}
        onPointerCancel={reset}
        onClick={() => front.current && onOpen(front.current)}
        style={{ visibility: hidden ? 'hidden' : 'visible' }}
      >
        <div className="sb-scene">
          <div ref={body} className="sb-body">
            <div ref={front} className="sb-face sb-front">
              <CoverArt album={album} />
              <span className="sb-sheen" />
            </div>
            <div className="sb-face sb-spine">
              <span className="pb-foil">{album.title}</span>
            </div>
            <div className="sb-face sb-pages" />
            <div className="sb-face sb-top" />
            <div className="sb-face sb-back pb-cloth" />
          </div>
          <div className="sb-shadow" />
        </div>
      </button>
      <p className="mt-8 text-sm font-semibold tracking-[0.28em] text-ink">{album.title}</p>
      <p className="mt-1 text-xs text-ink-mute">{album.photos.length} photos</p>
    </li>
  );
}

/** Reserved space for an album that hasn't been delivered yet — deliberately has no text. */
function ShelfSlot() {
  return (
    <li className="flex flex-col items-center" aria-hidden="true">
      <div className="shelf-slot">
        <CloverGlyph className="size-10 text-[var(--mint)] opacity-30" />
      </div>
      <p className="mt-8 h-5" />
      <p className="mt-1 h-4" />
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Viewer faces                                                        */
/* ------------------------------------------------------------------ */
/** A raw photograph: shown whole (object-contain), untouched — no frame, overlay, blur or crop. */
function PhotoFace({ photo, half, load, hiRes }: { photo: Photo; half: 'L' | 'R' | 'full'; load: boolean; hiRes: boolean }) {
  const canvas: CSSProperties = half === 'full' ? { left: 0, width: '100%' } : { left: half === 'R' ? '-100%' : 0, width: '200%' };
  return (
    <div className="pb-face-inner pb-page">
      <div className="pb-canvas" style={canvas}>
        {load && (
          <img
            src={hiRes ? photo.full : photo.src}
            alt={half === 'R' ? '' : photo.alt}
            className="pb-shot"
            draggable={false}
            decoding="async"
          />
        )}
      </div>
    </div>
  );
}

function FaceView({ face, album, load, hiRes }: { face: Face; album: Album; load: boolean; hiRes: boolean }) {
  if (face.kind === 'cover')
    return (
      <div className="pb-face-inner">
        <CoverArt album={album} />
      </div>
    );
  if (face.kind === 'backCover')
    return (
      <div className="pb-face-inner pb-cloth relative grid place-items-center">
        <CloverGlyph className="pb-foil size-12 opacity-80" />
        <Ornate className="pb-ornate--cover" />
      </div>
    );
  if (face.kind === 'end')
    return (
      <div className="pb-face-inner pb-page" />
    );
  return <PhotoFace photo={album.photos[face.i]} half={face.half} load={load} hiRes={hiRes} />;
}

/* ------------------------------------------------------------------ */
/* Viewer                                                              */
/* ------------------------------------------------------------------ */
function useViewport() {
  const [vp, setVp] = useState({ w: 1200, h: 800 });
  useLayoutEffect(() => {
    const on = () => setVp({ w: innerWidth, h: innerHeight });
    on();
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);
  return vp;
}

type Phase = 'from' | 'enter' | 'open' | 'leave';

export function BookViewer({ album, origin, onClosed, startPage }: { album: Album; origin: HTMLElement; onClosed: () => void; startPage?: number }) {
  const n = album.photos.length;
  const { w: vw, h: vh } = useViewport();
  const spreadMode = vw >= 820 && vw >= vh * 0.9;

  // Geometry: spreads are 16:10; single pages fill the phone screen.
  let pageW: number;
  let pageH: number;
  if (spreadMode) {
    const spreadW = Math.min(vw - 170, (vh - 200) * 1.6, 1320);
    pageW = spreadW / 2;
    pageH = spreadW / 1.6;
  } else {
    pageW = Math.min(vw - 24, 560);
    pageH = Math.min(vh - 190, pageW * 1.85);
  }

  const faces = useMemo(() => (spreadMode ? spreadFaces(n) : pageFaces(n)), [spreadMode, n]);
  const leaves = faces.length / 2;

  const [phase, setPhase] = useState<Phase>('from');
  const [closed, setClosed] = useState(true);
  const [p, setP] = useState(() => Math.min(n, Math.max(1, startPage ?? 1))); // current photo (1-based)
  const [turning, setTurning] = useState<Set<number>>(new Set());
  const [turnDir, setTurnDir] = useState<'fwd' | 'back'>('fwd');
  const [seen, setSeen] = useState<Set<number>>(new Set([0, 1]));
  const stage = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const [fromT, setFromT] = useState('none');

  const flipped = closed ? 0 : spreadMode ? p : Math.floor((p + 1) / 2);
  const shift = closed ? -pageW / 2 : spreadMode ? 0 : p % 2 === 0 ? -pageW / 2 : pageW / 2;

  // lazy-load photos near the current one
  useEffect(() => {
    setSeen((prev) => {
      const next = new Set(prev);
      for (let i = p - 2; i <= p + 2; i++) if (i >= 0 && i < n) next.add(i);
      return next.size === prev.size ? prev : next;
    });
  }, [p, n]);

  // which leaves are mid-turn (shading + lift + stagger)
  const prevFlipped = useRef(flipped);
  const lastFlipped = prevFlipped.current;
  useEffect(() => {
    const a = prevFlipped.current;
    prevFlipped.current = flipped;
    if (a === flipped) return;
    const s = new Set<number>();
    for (let i = Math.min(a, flipped); i < Math.max(a, flipped); i++) s.add(i);
    setTurning(s);
    setTurnDir(flipped > a ? 'fwd' : 'back');
    const id = setTimeout(() => setTurning(new Set()), FLIP_MS + 80 * s.size);
    return () => clearTimeout(id);
  }, [flipped]);

  const flipFromOrigin = useCallback(() => {
    const r = origin.getBoundingClientRect();
    const s = stage.current!.getBoundingClientRect();
    const dx = r.left + r.width / 2 - (s.left + s.width / 2);
    const dy = r.top + r.height / 2 - (s.top + s.height / 2);
    const k = r.width / pageW;
    const ky = r.height / pageH;
    return `translate3d(${dx}px, ${dy}px, 0) scale(${k}, ${ky}) rotateY(22deg)`;
  }, [origin, pageW, pageH]);

  /* open */
  useLayoutEffect(() => {
    setFromT(flipFromOrigin());
    (window as unknown as { __lenis?: { stop(): void } }).__lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    let t1 = 0;
    const r1 = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setPhase('enter');
        t1 = window.setTimeout(
          () => {
            setClosed(false);
            setPhase('open');
            closeBtn.current?.focus({ preventScroll: true });
          },
          reducedMotion() ? 0 : MOVE_MS - 80,
        );
      }),
    );
    return () => {
      cancelAnimationFrame(r1);
      clearTimeout(t1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* close */
  const close = useCallback(() => {
    if (phase === 'leave') return;
    const was = flipped;
    setClosed(true);
    const wait = reducedMotion() ? 0 : was ? FLIP_MS * 0.75 + 70 * was : 0;
    window.setTimeout(() => {
      setFromT(flipFromOrigin());
      setPhase('leave');
      window.setTimeout(
        () => {
          (window as unknown as { __lenis?: { start(): void } }).__lenis?.start();
          document.documentElement.style.overflow = '';
          onClosed();
        },
        reducedMotion() ? 0 : MOVE_MS,
      );
    }, wait);
  }, [phase, flipped, flipFromOrigin, onClosed]);

  const next = useCallback(() => !closed && setP((x) => Math.min(n, x + 1)), [closed, n]);
  const prev = useCallback(() => !closed && setP((x) => Math.max(1, x - 1)), [closed]);

  // keyboard + focus trap
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'Home') setP(1);
      else if (e.key === 'End') setP(n);
      else if (e.key === 'Tab' && dialog.current) {
        const f = Array.from(dialog.current.querySelectorAll<HTMLElement>('button:not([disabled])'));
        if (!f.length) return;
        const i = f.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && i === f.length - 1) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [close, next, prev, n]);

  // swipe + tap-to-turn
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    down.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onUp = (e: React.PointerEvent) => {
    const d = down.current;
    down.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? next() : prev();
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && performance.now() - d.t < 400 && (e.target as HTMLElement).closest('.pb-book')) {
      const s = stage.current!.getBoundingClientRect();
      (e.clientX > s.left + s.width / 2 ? next : prev)();
    }
  };

  const wrapStyle: CSSProperties =
    phase === 'from' || phase === 'leave'
      ? { transform: fromT, transition: phase === 'leave' ? `transform ${MOVE_MS}ms cubic-bezier(.6,0,.3,1)` : 'none' }
      : { transform: 'none', transition: `transform ${MOVE_MS}ms cubic-bezier(.2,.8,.2,1)` };
  const chrome = phase === 'open';
  const current = album.photos[p - 1];

  const faceLoaded = (f: Face) => f.kind !== 'photo' || seen.has(f.i);

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={`${album.title} photo album`}
      className="pb-overlay fixed inset-0 z-[90] flex flex-col overflow-hidden"
      data-phase={phase}
    >
      <div className="pb-scrim absolute inset-0" onClick={close} />

      <header className={`pb-chrome relative z-10 flex items-center justify-between gap-3 p-3 sm:p-5 ${chrome ? 'is-on' : ''}`}>
        <div className="glass flex min-w-0 items-center gap-3 rounded-full px-4 py-2.5 text-sm">
          <CloverGlyph className="size-4 shrink-0 text-mint" />
          <span className="truncate font-semibold tracking-[0.2em]">{album.title}</span>
        </div>
        <button ref={closeBtn} type="button" data-press onClick={close} className="glass grid size-11 shrink-0 place-items-center rounded-full" aria-label="Close album">
          <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <div ref={stage} className="pb-stage relative z-[5] flex flex-1 items-center justify-center" onPointerDown={onDown} onPointerUp={onUp} style={{ touchAction: 'none' }}>
        <div className="pb-wrap" style={wrapStyle}>
          <div className="pb-book" style={{ width: pageW * 2, height: pageH, transform: `translate3d(${shift}px,0,0)` }}>
            {Array.from({ length: leaves }, (_, j) => {
              const isFlipped = j < flipped;
              const isTurning = turning.has(j);
              const z = isFlipped ? j * 0.6 : (leaves - j) * 0.6;
              const a = lastFlipped;
              const delay = flipped > a && j >= a && j < flipped ? (j - a) * 70 : flipped < a && j >= flipped && j < a ? (a - 1 - j) * 70 : 0;
              const front = faces[2 * j];
              const back = faces[2 * j + 1];
              return (
                <div
                  key={`${spreadMode ? 's' : 'p'}-${j}`}
                  className={`pb-leaf ${isTurning ? `is-turning turn-${turnDir}` : ''}`}
                  style={{
                    transform: `translateZ(${z + (isTurning ? 2 : 0)}px) rotateY(${isFlipped ? -180 : 0}deg)`,
                    zIndex: isTurning ? 500 : isFlipped ? 100 + j : 100 + (leaves - j),
                    transitionDelay: `${delay}ms`,
                    ['--turn-delay' as string]: `${delay}ms`,
                  }}
                >
                  {/* hinge half */}
                  <div className="pb-seg pb-seg-in">
                    <div className="pb-face pb-front">
                      <div className="pb-slice" style={{ left: 0 }}>
                        <FaceView face={front} album={album} load={faceLoaded(front)} hiRes={spreadMode} />
                      </div>
                    </div>
                    <div className="pb-face pb-back">
                      <div className="pb-slice" style={{ left: '-100%' }}>
                        <FaceView face={back} album={album} load={faceLoaded(back)} hiRes={spreadMode} />
                      </div>
                    </div>
                  </div>
                  {/* outer half — bends as the page turns, so the paper curls instead of swinging stiffly */}
                  <div className="pb-seg pb-seg-out">
                    <div className="pb-face pb-front">
                      <div className="pb-slice" style={{ left: '-100%' }}>
                        <FaceView face={front} album={album} load={faceLoaded(front)} hiRes={spreadMode} />
                      </div>
                    </div>
                    <div className="pb-face pb-back">
                      <div className="pb-slice" style={{ left: 0 }}>
                        <FaceView face={back} album={album} load={faceLoaded(back)} hiRes={spreadMode} />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {spreadMode && (
          <>
            <button type="button" data-press onClick={prev} disabled={p <= 1} className={`pb-nav glass left-4 lg:left-6 ${chrome ? 'is-on' : ''}`} aria-label="Previous photo">
              <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </button>
            <button type="button" data-press onClick={next} disabled={p >= n} className={`pb-nav glass right-4 lg:right-6 ${chrome ? 'is-on' : ''}`} aria-label="Next photo">
              <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
          </>
        )}
      </div>

      <footer className={`pb-chrome relative z-10 flex flex-col items-center gap-2.5 px-4 pt-2 pb-4 ${chrome ? 'is-on' : ''}`}>
        <div className="flex items-center gap-3">
          {!spreadMode && (
            <button type="button" data-press onClick={prev} disabled={p <= 1} className="glass grid size-11 place-items-center rounded-full disabled:opacity-35" aria-label="Previous photo">
              <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </button>
          )}
          <p className="glass min-w-36 rounded-full px-4 py-2.5 text-center text-xs font-semibold tabular-nums" aria-live="polite">
            Photo {p} of {n}
          </p>
          {!spreadMode && (
            <button type="button" data-press onClick={next} disabled={p >= n} className="glass grid size-11 place-items-center rounded-full disabled:opacity-35" aria-label="Next photo">
              <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
          )}
        </div>
        {current?.exif.length > 0 && (
          <p className="max-w-[90vw] text-center text-[0.7rem] leading-relaxed text-ink-mute">{current.exif.join('  ·  ')}</p>
        )}
        <div className="h-0.5 w-40 overflow-hidden rounded-full bg-[var(--line)]" aria-hidden="true">
          <div className="h-full rounded-full bg-[var(--mint)] transition-[width] duration-700" style={{ width: `${Math.round((p / n) * 100)}%` }} />
        </div>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export default function PhotoBooks({ albums, slots = 0 }: { albums: Album[]; slots?: number }) {
  const [open, setOpen] = useState<{ album: Album; origin: HTMLElement; page?: number } | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  // Deep link: ?album=<slug>[&page=<n>] opens that book on load (shareable album links).
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const album = albums.find((a) => a.slug === q.get('album'));
    if (!album) return;
    const id = setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-book="${album.slug}"] .sb-front`);
      if (el) setOpen({ album, origin: el, page: Number(q.get('page')) || undefined });
    }, 500);
    return () => clearTimeout(id);
  }, [albums]);

  return (
    <>
      <ul className="flex flex-wrap items-start justify-center gap-x-14 gap-y-20">
        {albums.map((a) => (
          <ShelfBook
            key={a.slug}
            album={a}
            hidden={open?.album.slug === a.slug}
            onOpen={(el) => {
              returnFocus.current = el.closest('button');
              setOpen({ album: a, origin: el });
            }}
          />
        ))}
        {Array.from({ length: slots }, (_, i) => (
          <ShelfSlot key={`slot-${i}`} />
        ))}
      </ul>
      {open && (
        <BookViewer
          key={open.album.slug}
          album={open.album}
          origin={open.origin}
          startPage={open.page}
          onClosed={() => {
            setOpen(null);
            requestAnimationFrame(() => returnFocus.current?.focus({ preventScroll: true }));
          }}
        />
      )}
    </>
  );
}
