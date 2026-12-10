import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Albums — one JSON file per album in src/content/albums/<album>.json,
 * photos in src/assets/albums/<album>/ (same name).
 *
 * Only what the client provides goes here: the album name, its position, and
 * (optionally) which file is the book cover. Every image in the folder becomes a
 * page, sorted by filename; the cover file is used for the cover only.
 * Camera / lens / exposure / date are read from each photo's own EXIF data.
 */
const albums = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/albums' }),
  schema: z.object({
    title: z.string(),
    order: z.number().default(0),
    cover: z.string().optional(),
    /** Where the album was shot — only as provided by the client / the album itself. */
    location: z.string().optional(),
    /** Optional category tag (e.g. Places, Events, Days) — only if the client provides one. */
    category: z.string().optional(),
    /** Photo used as the full-bleed showcase backdrop (defaults to the cover). */
    backdrop: z.string().optional(),
    /** Shown in the homepage Top 3 showcase (max 3, by `order`). */
    featured: z.boolean().default(false),
  }),
});

export const collections = { albums };
