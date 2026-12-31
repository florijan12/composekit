import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * One Markdown file per app in `src/content/apps/`.
 *
 * The frontmatter holds everything the page needs to render a working
 * deployment card: the Compose file, the optional `.env` file, the secrets
 * that should be generated in the browser, and the reverse-proxy details.
 */
const apps = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/apps' }),
  schema: z.object({
    title: z.string(),
    tagline: z.string(),
    category: z.string(),
    replaces: z.array(z.string()).default([]),
    featured: z.boolean().default(false),

    /** Human-readable RAM figure, e.g. "~50 MB". */
    ram: z.string(),
    /** Numeric RAM in MB, used for the "under X MB" filters and sorting. */
    ramMb: z.number(),
    arch: z.array(z.string()).default(['amd64', 'arm64']),
    disk: z.string().optional(),
    image: z.string(),
    defaultPort: z.number(),

    website: z.string().url(),
    github: z.string().url(),
    docs: z.string().url().optional(),

    /** Last date the template was booted and checked, ISO `YYYY-MM-DD`. */
    verified: z.string(),
    version: z.string().optional(),

    /** Secrets to generate client-side and drop into the Compose file. */
    secrets: z
      .array(
        z.object({
          key: z.string(),
          kind: z.enum(['hex', 'base64', 'password']).default('hex'),
          bytes: z.number().default(24),
          label: z.string().optional(),
        }),
      )
      .default([]),

    /** `docker-compose.yml`, with `${VAR}` references resolved from `.env`. */
    compose: z.string(),
    /** `.env` contents. `{{KEY}}` is replaced with a generated secret. */
    env: z.string().optional(),

    proxy: z.object({
      /** Service name inside the Compose file. */
      service: z.string(),
      /** Container port the proxy should hit. */
      port: z.number(),
      /** Example public hostname shown in the snippets. */
      host: z.string(),
      /** Set true for apps that need WebSocket upgrades. */
      websocket: z.boolean().default(false),
    }),
  }),
});

export const collections = { apps };
