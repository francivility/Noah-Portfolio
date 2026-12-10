// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';

// On Vercel (which sets VERCEL=1) build for Vercel; everywhere else build the standalone Node server.
const onVercel = !!process.env.VERCEL;

// https://astro.build/config
export default defineConfig({
  // Canonical URL: the Vercel production domain when deployed there, otherwise the placeholder.
  // TODO: set SITE_URL (or this value) to the real custom domain once one is connected.
  site: process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://noahhagad.com'),

  // Pages are pre-rendered (static HTML). Only /api/contact runs on the server
  // (a Vercel serverless function on Vercel, the Node.js server elsewhere).
  output: 'static',
  adapter: onVercel ? vercel() : node({ mode: 'standalone' }),

  // mozjpeg: smaller JPEGs at the same quality. Album photos are served as optimized JPEG because
  // it keeps Noah's fine film grain intact (WebP smooths grain away at comparable sizes).
  image: {
    service: { entrypoint: 'astro/assets/services/sharp', config: { jpeg: { mozjpeg: true } } },
  },

  integrations: [react()],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },

  vite: {
    plugins: [tailwindcss()],
    ssr: {
      // drei/fiber ship ESM that should be bundled for SSR of islands
      noExternal: ['@react-three/drei', '@react-three/fiber', 'three'],
    },
  },
});
