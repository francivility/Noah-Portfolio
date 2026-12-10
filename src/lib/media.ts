/**
 * Build-time media helpers.
 *  - Portrait:  first image in src/assets/portrait/
 *  - Backdrops: optional src/assets/backdrops/hero.* and footer.*
 *  - Albums:    src/content/albums/<album>.json + every image in src/assets/albums/<album>/
 *               Photos are ordered by filename (01 = lead hero shot, which is also the book
 *               cover and showcase backdrop unless the JSON says otherwise).
 *               An album only appears once its folder contains photos — no placeholders.
 *               Camera metadata is read from each file's EXIF (never typed in by hand).
 */
import { getImage } from 'astro:assets';
import { getCollection } from 'astro:content';
import type { ImageMetadata } from 'astro';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import exifr from 'exifr';

type Mod = { default: ImageMetadata };

const albumFiles = import.meta.glob<Mod>('/src/assets/albums/**/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}', { eager: true });
const portraitFiles = import.meta.glob<Mod>('/src/assets/portrait/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}', { eager: true });
const backdropFiles = import.meta.glob<Mod>('/src/assets/backdrops/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}', { eager: true });

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

export function getPortrait(): ImageMetadata | null {
  const key = Object.keys(portraitFiles).sort(byName)[0];
  return key ? portraitFiles[key].default : null;
}

export function getBackdrop(name: 'hero' | 'footer'): ImageMetadata | null {
  const key = Object.keys(backdropFiles).find((k) => path.posix.basename(k).toLowerCase().startsWith(name + '.'));
  return key ? backdropFiles[key].default : null;
}

/* ------------------------------------------------------------------ */

export interface BookPhoto {
  src: string; // web size: longest edge 1280px (cards, covers, phones)
  srcWidth: number;
  full: string; // full size: longest edge 2200px — crisp on Retina / 4K
  fullWidth: number;
  width: number;
  height: number;
  alt: string;
  /** Lines built only from EXIF data present in the file. */
  exif: string[];
  /** Capture date (YYYY-MM-DD) and camera model, from EXIF when present. */
  taken?: string;
  camera?: string;
}

export interface BookAlbum {
  slug: string;
  title: string;
  cover: BookPhoto;
  photos: BookPhoto[];
  /** full-bleed backdrop photo for the homepage showcase */
  backdrop: BookPhoto;
  location?: string;
  category?: string;
  /** e.g. "Dec 2024 – Jul 2025" — derived from the photos' EXIF capture dates */
  dateRange?: string;
  /** distinct camera models found in the photos' EXIF */
  cameras: string[];
  /** flagged for the homepage Top 3 showcase */
  featured: boolean;
}

/** Places in the homepage showcase. */
export const FEATURED_PLACES = 3;

/**
 * Albums in the Top 3 showcase: those flagged `featured: true` (by `order`), capped at 3.
 * If no album is flagged yet, the first 3 by `order` are used.
 */
export async function getFeaturedAlbums(): Promise<BookAlbum[]> {
  const all = await getAlbums();
  const flagged = all.filter((a) => a.featured);
  return (flagged.length ? flagged : all).slice(0, FEATURED_PLACES);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type Exif = { lines: string[]; taken?: string; camera?: string };
async function readExif(globKey: string): Promise<Exif> {
  try {
    // read the file ourselves: exifr's own file reading leaves a FileHandle open, which newer
    // Node.js versions (26+) turn into a hard build error
    const bytes = await readFile(path.join(process.cwd(), globKey));
    const x = await exifr.parse(bytes, {
      pick: ['Make', 'Model', 'LensModel', 'FNumber', 'ExposureTime', 'ISO', 'FocalLength', 'DateTimeOriginal'],
      reviveValues: false, // keep the camera's own date string — no timezone guessing
    });
    if (!x) return { lines: [] };
    const lines: string[] = [];
    const make = String(x.Make ?? '').trim();
    const model = String(x.Model ?? '').trim();
    const camera = model ? (model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`.trim()) : '';
    if (camera) lines.push(camera);
    if (x.LensModel) lines.push(String(x.LensModel).trim());
    const exp: string[] = [];
    if (x.FocalLength) exp.push(`${Math.round(Number(x.FocalLength))}mm`);
    if (x.FNumber) exp.push(`f/${+Number(x.FNumber).toFixed(1)}`);
    if (x.ExposureTime) {
      const t = Number(x.ExposureTime);
      exp.push(t >= 1 ? `${t}s` : `1/${Math.round(1 / t)}s`);
    }
    if (x.ISO) exp.push(`ISO ${x.ISO}`);
    if (exp.length) lines.push(exp.join(' · '));
    const m = /^(\d{4}):(\d{2}):(\d{2})/.exec(String(x.DateTimeOriginal ?? ''));
    if (m) lines.push(`${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}`);
    return { lines, taken: m ? `${m[1]}-${m[2]}-${m[3]}` : undefined, camera: camera || undefined };
  } catch {
    return { lines: [] };
  }
}

/** Web-optimised sizes: longest edge in px (never upscaled; aspect ratio always preserved). */
const LONG_EDGE = 2200;
const SMALL_EDGE = 1280;
// floor (not round) so the longest edge never exceeds the cap, even after the encoder rounds the other side
const fitWidth = (m: ImageMetadata, edge: number) =>
  Math.max(m.width, m.height) <= edge ? m.width : Math.floor((m.width * (edge - 0.5)) / Math.max(m.width, m.height));

async function toPhoto(key: string, alt: string): Promise<BookPhoto> {
  const meta = albumFiles[key].default;
  const srcWidth = fitWidth(meta, SMALL_EDGE);
  const fullWidth = fitWidth(meta, LONG_EDGE);
  // A JPEG that already fits a size cap is served exactly as delivered: it is already compressed,
  // so re-encoding could only lose detail. PNGs and oversized camera originals are resized (aspect
  // ratio kept) to optimized JPEG (mozjpeg) q84 full / q80 cards & phones. JPEG, not WebP: it keeps
  // the fine film grain in these edits (SSIM ≈ 0.995 vs ≈ 0.96 for WebP at the same quality).
  const isJpeg = /\.jpe?g$/i.test(key);
  const fits = (edge: number) => isJpeg && Math.max(meta.width, meta.height) <= edge;
  const [small, full, exif] = await Promise.all([
    fits(SMALL_EDGE) ? { src: meta.src } : getImage({ src: meta, width: srcWidth, format: 'jpeg', quality: 80 }),
    fits(LONG_EDGE) ? { src: meta.src } : getImage({ src: meta, width: fullWidth, format: 'jpeg', quality: 84 }),
    readExif(key),
  ]);
  return { src: small.src, srcWidth, full: full.src, fullWidth, width: meta.width, height: meta.height, alt, exif: exif.lines, taken: exif.taken, camera: exif.camera };
}

let cache: Promise<BookAlbum[]> | null = null;
export function getAlbums(): Promise<BookAlbum[]> {
  if (import.meta.env.DEV) cache = null; // pick up newly dropped photos while developing
  cache ??= getCollection('albums').then(async (entries) => {
    const sorted = entries.sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id));
    const books = await Promise.all(
      sorted.map(async (entry): Promise<BookAlbum | null> => {
        const prefix = `/src/assets/albums/${entry.id}/`;
        // every image in the folder is shown — none are skipped
        const keys = Object.keys(albumFiles).filter((k) => k.startsWith(prefix)).sort(byName);
        if (!keys.length) return null; // folder still empty → album not shown
        const title = entry.data.title;
        // Every file is a gallery page (in filename order). The cover — JSON `cover`, else the
        // first file — is one of those pages, so nothing is ever left out or shown twice.
        const pageKeys = keys;
        const photos = await Promise.all(pageKeys.map((k, i) => toPhoto(k, `${title} — photo ${i + 1} of ${pageKeys.length}`)));
        const coverIdx = Math.max(0, entry.data.cover ? pageKeys.findIndex((k) => path.posix.basename(k) === entry.data.cover) : 0);
        const cover = photos[coverIdx];
        const dates = photos.map((p) => p.taken).filter((d): d is string => !!d).sort();
        const fmt = (d: string) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
        const dateRange = dates.length ? (fmt(dates[0]) === fmt(dates[dates.length - 1]) ? fmt(dates[0]) : `${fmt(dates[0])} – ${fmt(dates[dates.length - 1])}`) : undefined;
        const cameras = [...new Set(photos.map((p) => p.camera).filter((c): c is string => !!c))];
        const bdIdx = entry.data.backdrop ? pageKeys.findIndex((k) => path.posix.basename(k) === entry.data.backdrop) : -1;
        const backdrop = bdIdx >= 0 ? photos[bdIdx] : cover;
        return { slug: entry.id, title, cover, photos, backdrop, location: entry.data.location, category: entry.data.category, dateRange, cameras, featured: entry.data.featured };
      }),
    );
    return books.filter((b): b is BookAlbum => b !== null);
  });
  return cache;
}
