/**
 * Interactive 3D photo books (CSS 3D — GPU-composited, smooth on phones).
 *
 * Shelf — each album is a closed hardcover (cover, spine, page block) that tilts toward the
 *         mouse / finger. Clicking a book swings its cover open and leads straight into the
 *         album's full-bleed scrolling gallery (AlbumGallery), where every photograph is shown
 *         raw — whole, uncropped, unframed — in its own neutral palette.
 *
 * Content rule: only the album title, the photos and EXIF data from the files are displayed.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlbumGallery } from './AlbumGallery';

export interface Photo {
  src: string;
  srcWidth: number;
  full: string;
  fullWidth: number;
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
  featured?: boolean;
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
        <img src={album.cover.src} alt="" className="h-full w-full object-cover" draggable={false} loading="lazy" decoding="async" />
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
      <p className="mt-1 text-xs text-ink-mute">
        {album.photos.length} {album.photos.length === 1 ? 'photo' : 'photos'}
      </p>
    </li>
  );
}

/* ------------------------------------------------------------------ */
export interface ShelfGroup {
  /** heading shown above the group (omitted when there is only one group) */
  title?: string;
  albums: Album[];
}

/**
 * The /albums archive: one or more groups of 3D books (e.g. Featured, then Archive) laid out on a
 * responsive grid. Every album — featured or not — opens straight into its scrolling gallery.
 */
export default function PhotoBooks({ groups }: { groups: ShelfGroup[] }) {
  const [open, setOpen] = useState<{ album: Album; origin: HTMLElement; page?: number } | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const all = groups.flatMap((g) => g.albums);

  // Deep link: ?album=<slug>[&page=<n>] opens that album on load (shareable album links).
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const album = all.find((a) => a.slug === q.get('album'));
    if (!album) return;
    const id = setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-book="${album.slug}"] .sb-front`);
      if (el) setOpen({ album, origin: el, page: Number(q.get('page')) || undefined });
    }, 500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups]);

  return (
    <>
      {groups
        .filter((g) => g.albums.length)
        .map((g, gi) => (
          <section key={g.title ?? gi} className="shelf-group" aria-label={g.title ?? 'Albums'}>
            {g.title && (
              <h2 className="shelf-group-title">
                <span>{g.title}</span>
                <span className="shelf-group-count">{g.albums.length}</span>
              </h2>
            )}
            <ul className="shelf-grid">
              {g.albums.map((a) => (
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
            </ul>
          </section>
        ))}
      {open &&
        createPortal(
          <AlbumGallery
            key={open.album.slug}
            album={open.album}
            origin={open.origin}
            flap={<CoverArt album={open.album} />}
            startIndex={open.page ? open.page - 1 : 0}
            onClosed={() => {
              setOpen(null);
              requestAnimationFrame(() => returnFocus.current?.focus({ preventScroll: true }));
            }}
          />,
          document.body,
        )}
    </>
  );
}
