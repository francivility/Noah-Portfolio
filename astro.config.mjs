// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';

// https://astro.build/config
export default defineConfig({
  // TODO: change to the real domain when deployed
  site: 'https://noahhagad.com',

  // Pages are pre-rendered (static HTML). Only /api/contact runs on the Node.js server.
  output: 'static',
  adapter: node({ mode: 'standalone' }),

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
