import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const secretSchema = z.object({
  key: z.string(),
  kind: z.enum(['hex', 'base64', 'password']).default('hex'),
  bytes: z.number().default(24),
  label: z.string().optional(),
});

const proxySchema = z.object({
  /** Service name inside the Compose file. */
  service: z.string(),
  /** Container port the proxy should hit. */
  port: z.number(),
  /** Example public hostname shown in the snippets. */
  host: z.string(),
  /** Set true for apps that need WebSocket upgrades. */
  websocket: z.boolean().default(false),
});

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
    secrets: z.array(secretSchema).default([]),

    /** `docker-compose.yml`, with `${VAR}` references resolved from `.env`. */
    compose: z.string(),
    /** `.env` contents. `{{KEY}}` is replaced with a generated secret. */
    env: z.string().optional(),

    proxy: proxySchema,

    /** Day-1 / day-2 operations notes shown under the compose card. */
    runbook: z
      .object({
        firstBoot: z.string(),
        backupPaths: z.array(z.string()).default([]),
        databaseType: z.string().optional(),
        update: z.string().default('docker compose pull && docker compose up -d'),
        gotcha: z
          .object({
            title: z.string(),
            body: z.string(),
            cmd: z.string().optional(),
          })
          .optional(),
      })
      .optional(),
  }),
});

/**
 * Curated multi-app bundles in `src/content/stacks/`. Same interactive card as
 * an app, but the Compose file wires several services together.
 */
const stacks = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/stacks' }),
  schema: z.object({
    title: z.string(),
    tagline: z.string(),
    /** App slugs from `apps`, shown as chips and cross-linked. */
    apps: z.array(z.string()),
    /** What this bundle is for: "1 GB VPS", "Local AI", … */
    useCase: z.string(),
    ram: z.string(),
    ramMb: z.number(),
    arch: z.array(z.string()).default(['amd64', 'arm64']),
    disk: z.string().optional(),
    verified: z.string(),

    secrets: z.array(secretSchema).default([]),
    compose: z.string(),
    env: z.string().optional(),
    proxy: proxySchema,

    /** Optional day-1/day-2 notes — a stack can need multi-service setup. */
    runbook: z
      .object({
        firstBoot: z.string(),
        backupPaths: z.array(z.string()).default([]),
        databaseType: z.string().optional(),
        update: z.string().default('docker compose pull && docker compose up -d'),
        gotcha: z
          .object({ title: z.string(), body: z.string(), cmd: z.string().optional() })
          .optional(),
      })
      .optional(),
  }),
});

export const collections = { apps, stacks };
