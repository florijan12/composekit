# ComposeKit

Verified Docker Compose templates for self-hosted apps — with the part every
"awesome self-hosted" list skips: **a Compose file that actually boots.**

Pick an app, toggle **CLI** or **Portainer**, generate your secrets in the
browser, copy, done.

```
/                       → searchable directory + constraint chips + stacks
/apps/vaultwarden/      → one page per app, interactive compose card
/apps/?max=256&arch=arm64 → filters are URL-addressable
/stacks/1gb-vps-starter/ → curated multi-container bundle, same widget
/ram/under-256mb/       → programmatic "fits on your hardware" landing page
/hardware/raspberry-pi/ → same, filtered by architecture + RAM
```

## What makes it different

| Feature | Why it matters |
| --- | --- |
| **CLI ↔ Portainer / Dockge toggle** | Web GUIs parse compose files without a project directory, so relative `./data` mounts land in `/data`. Portainer mode inlines every `${VAR}` and rewrites mounts to `/opt/stacks/<app>/…`. |
| **Secrets generated in the browser** | `crypto.getRandomValues()` fills `POSTGRES_PASSWORD`, `ADMIN_TOKEN`, `N8N_ENCRYPTION_KEY`… Nothing is sent to a server; the page ships no secrets and logs none. |
| **Reverse-proxy tabs** | Traefik labels, a Caddyfile, or Nginx Proxy Manager steps — generated from each app's real service name and container port. |
| **`docker compose config` in CI** | Every template *and every stack* is parsed by Docker itself on push, on PR, and weekly, so broken YAML never reaches the site. |
| **Programmatic hardware pages** | `/ram/under-256mb/`, `/hardware/raspberry-pi/` … generated from `ramMb` + `arch` in frontmatter, so long-tail searches land on a page instead of a query string. |
| **Realistic RAM figures** | `docker stats` after the stack settles, not a copy-pasted marketing number. |
| **Live domain + timezone customizer** | Type your domain once: every `example.com` URL, proxy label and ACME email is rewritten, published ports are dropped when a proxy is selected, and the choice is remembered for the rest of the catalog (`localStorage`, key `ck-prefs-v1`). |
| **Light + dark themes** | Semantic CSS tokens (`--color-canvas`, `--color-ink`, …) flipped by `data-theme`; the OS preference is the default and the toggle persists. The code panel stays dark in both, because the YAML colouring is tuned for it. |
| **⌘K command palette** | Native `<dialog>` over a static `search.json` index — jumps to apps, stacks and filters without a search service. |
| **One-paste deploy** | A third tab wraps the compose file and `.env` into a self-contained POSIX script (`mkdir`, quoted heredocs, `chmod 600 .env`, `docker compose up -d`). Nothing is fetched: every line is visible before you run it, and generated secrets are baked in. The stack builder exports the merged equivalent. |
| **Runbook per app** | Under every compose card: a host gotcha that actually blocks first boot (port 53 held by `systemd-resolved`, Redis overcommit, bcrypt hash quoting), the first-boot URL/step, the folders to back up, and a safe-update command — each copyable. |
| **Stack builder** | Tick cards to combine templates: live combined RAM against a chosen host size, then export a merged `docker-compose.yml` + `.env`. Env keys are namespaced per app, ports are dropped, and service-name collisions are refused rather than silently merged. |

## Stack

- **Astro 7** (static output, zero JS except the compose widget)
- **Tailwind CSS 4** via `@tailwindcss/vite`
- **Content Layer** collections — one Markdown file per app
- `@astrojs/sitemap` for `sitemap-index.xml`

## Getting started

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
npm run validate # docker compose config on every template
```

`npm run validate` needs a Docker CLI on `PATH` (it only parses — nothing is
pulled or started). Every app and stack is checked in **four** shapes: CLI
(`.env` + relative mounts), Portainer (inlined env + `/opt/stacks` mounts), and
the Traefik / Caddy / NPM proxy variants with the port stripped and the external
network added. Pass a slug to check one: `npm run validate -- immich`.

## Adding a stack

`src/content/stacks/<slug>.md` bundles several apps into one Compose file. Same
frontmatter ideas as an app, plus `apps:` (slugs, used for the chips and
cross-links) and `useCase:`. Referenced app slugs must exist — the stack page
links to them, and a typo silently drops the chip.

Keep `ramMb` honest for the *whole bundle*, not just the biggest service; it
feeds the homepage sort and the `/ram/` landing pages.

## Adding an app

Create `src/content/apps/<slug>.md`. The slug becomes the URL (`/apps/<slug>/`).
Frontmatter is validated by `src/content.config.ts`; the Markdown body is
rendered as the notes column.

```yaml
---
title: Vaultwarden
tagline: One-sentence pitch.
category: 'Password managers'
replaces: ['1Password', 'Bitwarden Premium']
featured: true            # pinned to the top of the grid
ram: '~50 MB'             # shown as a badge
ramMb: 64                 # drives the "under X MB" filters
arch: ['amd64', 'arm64']
disk: '~200 MB'
image: 'vaultwarden/server:latest'
defaultPort: 8080
website: 'https://example.com'
github: 'https://github.com/owner/repo'
verified: '2026-12-31'    # last date you booted it
version: '1.34'

secrets:                  # generated client-side
  - key: ADMIN_TOKEN
    kind: password        # hex | base64 | password
    bytes: 32

compose: |                # canonical file: ${VAR} refs, relative ./data mounts
  services:
    vaultwarden:
      image: vaultwarden/server:latest
      environment:
        ADMIN_TOKEN: "${ADMIN_TOKEN}"
      volumes:
        - ./data:/data
      ports:
        - "8080:80"

env: |                    # optional; {{KEY}} is replaced by the generated value
  ADMIN_TOKEN={{ADMIN_TOKEN}}

proxy:
  service: vaultwarden    # service name inside the compose file
  port: 80                # container port the proxy should hit
  host: vault.example.com
  websocket: false

runbook:                  # optional; rendered under the compose card
  firstBoot: 'Open the HTTPS URL and create the account first...'
  backupPaths: ['./data']
  databaseType: 'SQLite + attachments in ./data'
  gotcha:                 # the thing that actually blocks first boot
    title: 'Browsers refuse the web vault over plain HTTP'
    body: 'Client-side crypto needs a secure context...'
    cmd: 'sudo systemctl status caddy'   # optional, copyable
---
```

Rules that keep the two output modes working:

1. Write the compose file **once**, in CLI form: `${VAR}` references plus
   relative `./` bind mounts. The Portainer variant is derived from it.
2. Never hard-code a password in `compose:` — put it in `secrets:` and reference
   it as `${KEY}`.
3. Every `${VAR}` used in `compose:` must have a matching line in `env:`.
   `npm run validate` fails loudly if it does not.
4. Run the stack once before you set `verified:` to today's date.
5. Keep the example domain as `example.com` and the timezone as a `TZ=` line in
   `env:` — the widget rewrites both live, and the proxy transform keys off the
   `proxy.service` block. Give the primary service a `ports:` mapping; that is
   what gets replaced with a network attachment when a proxy is chosen.

## Deploying

The site is fully static and deploys to **GitHub Pages** via
`.github/workflows/pages.yml` (build → `docker compose config` validation →
`upload-pages-artifact` → `deploy-pages`).

Live URL: <https://florijan12.github.io/composekit/>

Because it is a *project* site it is served from `/composekit/`, so `base` is set
in `astro.config.mjs` and **every internal link goes through `url()` from
`src/lib/paths.ts`**. Never write `href="/apps/"` directly — it will 404 on Pages.

Moving to a custom domain (or a root-level host like Cloudflare Pages) is a
two-line change: drop `base` and set `site` to the new origin.

One-time repo setup (already done): Settings → Pages → Source = **GitHub Actions**.


## Layout

```
src/
  content.config.ts        # schema for every app
  content/apps/*.md        # one file per template
  content/stacks/*.md      # multi-app bundles
  lib/
    paths.ts               # base-aware url() helper
    segments.ts            # /ram and /hardware landing-page definitions
  pages/search.json.ts     # static index for the ⌘K palette
  components/
    ComposeWidget.astro    # mode/proxy toggle, customizer, secrets, copy/download
    AppGrid.astro          # search + category/RAM/arch filters
    AppCard.astro
    SegmentPage.astro      # shared layout for /ram/<x> and /hardware/<x>
  layouts/Base.astro       # head, nav, footer
  pages/
    index.astro            # hero + directory
    apps/index.astro       # full directory
    apps/[...slug].astro   # per-app page + JSON-LD
    stacks/[...slug].astro # per-stack page
    ram/[segment].astro    # frontmatter-driven landing pages
    hardware/[segment].astro
scripts/validate-compose.mjs
.github/workflows/validate.yml
```
