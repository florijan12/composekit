---
title: Umami
tagline: 'Privacy-first web analytics: cookie-free, GDPR-friendly, under 2 KB of tracking script, and a single dashboard you can actually read. Self-hosted Plausible alternative.'
category: 'Analytics'
replaces: ['Google Analytics', 'Plausible Cloud', 'Fathom Analytics']
ram: '~200 MB'
ramMb: 256
arch: ['amd64', 'arm64']
disk: '~500 MB'
image: 'ghcr.io/umami-software/umami:postgresql-latest'
defaultPort: 3000
website: 'https://umami.is'
github: 'https://github.com/umami-software/umami'
docs: 'https://umami.is/docs'
verified: '2026-12-31'
version: 'postgresql-latest'
secrets:
  - key: DB_PASSWORD
    kind: password
    bytes: 28
    label: Postgres password
  - key: APP_SECRET
    kind: hex
    bytes: 32
    label: Session secret
compose: |
  services:
    umami:
      image: ghcr.io/umami-software/umami:postgresql-latest
      container_name: umami
      restart: unless-stopped
      depends_on:
        - umami-db
      environment:
        DATABASE_URL: "postgresql://umami:${DB_PASSWORD}@umami-db:5432/umami"
        APP_SECRET: "${APP_SECRET}"
        TZ: "${TZ}"
      ports:
        - "3000:3000"

    umami-db:
      image: postgres:16-alpine
      container_name: umami-db
      restart: unless-stopped
      environment:
        POSTGRES_USER: umami
        POSTGRES_PASSWORD: "${DB_PASSWORD}"
        POSTGRES_DB: umami
      volumes:
        - ./pgdata:/var/lib/postgresql/data
env: |
  TZ=Etc/UTC
  DB_PASSWORD={{DB_PASSWORD}}
  APP_SECRET={{APP_SECRET}}
proxy:
  service: umami
  port: 3000
  host: analytics.example.com
  websocket: false
runbook:
  firstBoot: 'Open port 3000 and log in with the seeded account admin / umami, then change the password immediately. Click + Add website to get your tracking snippet.'
  backupPaths: ['./pgdata']
  databaseType: 'PostgreSQL 16 in ./pgdata (the umami image runs its own migrations on start)'
  gotcha:
    title: 'It ships with admin / umami as the login'
    body: 'Umami seeds a default administrator on first boot. Anyone who finds the dashboard before you change it owns your analytics — including the ability to add sites and read every visitor report.'
---

### Before you start

- **Change the seeded password on first login.** `admin` / `umami` is documented by the project, which
  means it is also documented for anyone scanning for exposed dashboards.
- `APP_SECRET` signs sessions; generate it once and keep it. `DATABASE_URL` must reference the
  database host by its service name (`umami-db`), not `localhost`.
- The Postgres image runs Prisma migrations on start, so the first boot takes ~10 s longer and the
  UI returns 502 until it finishes.

### Tracking snippet

The script is under 2 KB and sets no cookies, so no consent banner is required in most
interpretations of GDPR — but the tracking domain still needs to be reachable from visitors, which
means putting it behind the same reverse proxy as the dashboard.

### Backups

`./pgdata` is the whole instance: sites, events and users. A `pg_dump` of the `umami` database is
enough and is far smaller than the raw data directory.
