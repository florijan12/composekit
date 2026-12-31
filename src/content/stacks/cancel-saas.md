---
title: Cancel $150/mo of SaaS
tagline: 'Workflow automation, a database UI, newsletters and analytics on one VPS — the Zapier + Airtable + Mailchimp + Google Analytics bill, replaced by five containers.'
apps: ['n8n', 'nocodb', 'listmonk', 'umami']
useCase: 'SaaS replacement'
ram: '~1.2 GB'
ramMb: 1200
arch: ['amd64', 'arm64']
disk: '~3 GB + your data'
verified: '2026-12-31'
secrets:
  - key: N8N_ENCRYPTION_KEY
    kind: hex
    bytes: 32
    label: n8n credential key — back this up
  - key: NC_JWT_SECRET
    kind: hex
    bytes: 32
    label: NocoDB session secret
  - key: UMAMI_APP_SECRET
    kind: hex
    bytes: 32
    label: Umami session secret
  - key: POSTGRES_PASSWORD
    kind: password
    bytes: 28
    label: Shared Postgres password
  - key: LISTMONK_ADMIN_PASSWORD
    kind: password
    bytes: 24
    label: Listmonk admin password
compose: |
  services:
    n8n:
      image: docker.n8n.io/n8nio/n8n:latest
      container_name: n8n
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        GENERIC_TIMEZONE: "${TZ}"
        N8N_HOST: "n8n.example.com"
        N8N_PROTOCOL: https
        WEBHOOK_URL: "https://n8n.example.com"
        N8N_ENCRYPTION_KEY: "${N8N_ENCRYPTION_KEY}"
      volumes:
        - ./n8n:/home/node/.n8n
      ports:
        - "5678:5678"

    nocodb:
      image: nocodb/nocodb:latest
      container_name: nocodb
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        NC_AUTH_JWT_SECRET: "${NC_JWT_SECRET}"
        NC_DISABLE_TELEMETRY: "true"
      volumes:
        - ./nocodb:/usr/app/data
      ports:
        - "8080:8080"

    listmonk:
      image: listmonk/listmonk:latest
      container_name: listmonk
      restart: unless-stopped
      depends_on:
        - postgres
      environment:
        TZ: "${TZ}"
        LISTMONK_app__address: "0.0.0.0:9000"
        LISTMONK_db__host: postgres
        LISTMONK_db__port: "5432"
        LISTMONK_db__user: postgres
        LISTMONK_db__password: "${POSTGRES_PASSWORD}"
        LISTMONK_db__database: listmonk
        LISTMONK_db__ssl_mode: disable
        LISTMONK_ADMIN_USER: "${LISTMONK_ADMIN_USER}"
        LISTMONK_ADMIN_PASSWORD: "${LISTMONK_ADMIN_PASSWORD}"
      volumes:
        - ./listmonk-uploads:/listmonk/uploads
      ports:
        - "9000:9000"

    umami:
      image: ghcr.io/umami-software/umami:postgresql-latest
      container_name: umami
      restart: unless-stopped
      depends_on:
        - postgres
      environment:
        TZ: "${TZ}"
        DATABASE_URL: "postgresql://postgres:${POSTGRES_PASSWORD}@postgres:5432/umami"
        APP_SECRET: "${UMAMI_APP_SECRET}"
      ports:
        - "3000:3000"

    postgres:
      image: postgres:16-alpine
      container_name: postgres
      restart: unless-stopped
      environment:
        POSTGRES_USER: postgres
        POSTGRES_PASSWORD: "${POSTGRES_PASSWORD}"
        POSTGRES_DB: umami
      volumes:
        - ./postgres:/var/lib/postgresql/data
env: |
  TZ=Etc/UTC
  LISTMONK_ADMIN_USER=admin
  N8N_ENCRYPTION_KEY={{N8N_ENCRYPTION_KEY}}
  NC_JWT_SECRET={{NC_JWT_SECRET}}
  UMAMI_APP_SECRET={{UMAMI_APP_SECRET}}
  POSTGRES_PASSWORD={{POSTGRES_PASSWORD}}
  LISTMONK_ADMIN_PASSWORD={{LISTMONK_ADMIN_PASSWORD}}
proxy:
  service: n8n
  port: 5678
  host: n8n.example.com
runbook:
  firstBoot: 'Create the n8n owner account (:5678), the NocoDB admin (:8080), the Listmonk admin (:9000) and change the seeded Umami login (:3000, admin / umami) — in that order.'
  backupPaths: ['./n8n', './nocodb', './postgres', './listmonk-uploads']
  databaseType: 'One shared PostgreSQL 16 (Umami + Listmonk databases) plus SQLite for n8n and NocoDB'
  gotcha:
    title: 'One manual step: create the listmonk database, then install'
    body: 'Postgres only creates the umami database, so the listmonk container restarts until its own database and tables exist. Run this once, after the first docker compose up: it starts Postgres, creates the database and runs the schema installer.'
    cmd: "docker compose up -d postgres && docker compose exec postgres psql -U postgres -c 'CREATE DATABASE listmonk;' && docker compose run --rm listmonk ./listmonk --install --yes"
---

### What this replaces

| Was paying for | Now runs | Container port |
| --- | --- | --- |
| Zapier | n8n | 5678 |
| Airtable | NocoDB | 8080 |
| Mailchimp | Listmonk | 9000 |
| Google Analytics | Umami | 3000 |

Roughly $150/month at typical small-team tiers — for a 2 GB VPS at €7–9/month, plus your own
deliverability responsibility for email, which is the real trade.

### Access

n8n is configured for **HTTPS** (`N8N_PROTOCOL`/`WEBHOOK_URL`), because that is the only sane setup
for webhooks from Stripe, GitHub and friends. Run this stack behind the proxy tabs below; if you
really want it on plain HTTP, change `N8N_PROTOCOL` to `http` and the `WEBHOOK_URL` to match, or n8n
will hand out `https://` webhook URLs that nothing can reach.

### Sizing, honestly

The five containers add up to about **1.2 GB**: n8n ~400 MB, NocoDB ~250 MB, Umami ~200 MB,
Postgres ~250 MB, Listmonk ~100 MB. So: a **2 GB VPS**, or a 1 GB box if you drop NocoDB — it is the
heaviest of the four for the least unique value when n8n already covers most Airtable workflows.

### The one manual step

Postgres initialises a single database (`umami`). Listmonk needs its own database **and** a schema
install; skipping it leaves that container restarting. The command is in the box above and in
Listmonk's own page — run it once, after the first `up`.

### Backups

Four separate state locations: `./n8n` (workflows), `./nocodb` (SQLite), `./postgres` (both
databases), `./listmonk-uploads` (campaign media). A `pg_dump` of `umami` and `listmonk` is smaller
and more portable than copying the data directory.

**Also save the generated `.env`.** The n8n encryption key and the Postgres password exist only
there: lose the key and every stored credential inside your workflows becomes unreadable, and lose
the password and the database is a sealed box.
