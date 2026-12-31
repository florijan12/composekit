// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  // Change this to your production domain before deploying — it drives
  // canonical URLs, Open Graph tags and sitemap.xml.
  site: 'https://composekit.dev',
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [sitemap()],
});
