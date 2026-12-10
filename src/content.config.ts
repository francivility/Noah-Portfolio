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
  }),
});

export const collections = { albums };
