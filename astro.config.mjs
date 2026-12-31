// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  // GitHub Pages project site: https://florijan12.github.io/composekit
  // `base` makes every link go through src/lib/paths.ts, so moving to a custom
  // domain later is a two-line change here (site without base).
  site: 'https://florijan12.github.io',
  base: '/composekit',
  trailingSlash: 'ignore',
  vite: {
    plugins: [tailwindcss()],
  },
  build: {
    // Inline the single stylesheet instead of emitting a hashed <link>: one less
    // request, and no unstyled render if a deploy replaces the asset hash while
    // someone has the page open (GitHub Pages keeps only the latest artifact).
    inlineStylesheets: 'always',
  },
  integrations: [sitemap()],
});
