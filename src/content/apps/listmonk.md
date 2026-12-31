---
title: Listmonk
tagline: 'Self-hosted newsletter and mailing list manager: campaigns, templates, bounce handling and a real API. One Go binary, no per-subscriber fee, no deliverability mystery.'
category: 'Email'
replaces: ['Mailchimp', 'ConvertKit', 'Buttondown']
ram: '~100 MB'
ramMb: 160
arch: ['amd64', 'arm64']
disk: '~400 MB'
image: 'listmonk/listmonk:latest'
defaultPort: 9000
website: 'https://listmonk.app'
github: 'https://github.com/knadh/listmonk'
docs: 'https://listmonk.app/docs/'
verified: '2026-12-31'
version: 'latest'
secrets:
  - key: DB_PASSWORD
    kind: password
    bytes: 28
    label: Postgres password
  - key: ADMIN_PASSWORD
    kind: password
    bytes: 24
    label: Admin password (used by --install)
compose: |
  services:
    listmonk:
      image: listmonk/listmonk:latest
      container_name: listmonk
      restart: unless-stopped
      depends_on:
        - listmonk-db
      environment:
        TZ: "${TZ}"
        LISTMONK_app__address: "0.0.0.0:9000"
        LISTMONK_db__host: listmonk-db
        LISTMONK_db__port: "5432"
        LISTMONK_db__user: listmonk
        LISTMONK_db__password: "${DB_PASSWORD}"
        LISTMONK_db__database: listmonk
        LISTMONK_db__ssl_mode: disable
        LISTMONK_ADMIN_USER: "${ADMIN_USER}"
        LISTMONK_ADMIN_PASSWORD: "${ADMIN_PASSWORD}"
      volumes:
        - ./uploads:/listmonk/uploads
      ports:
        - "9000:9000"

    listmonk-db:
      image: postgres:16-alpine
      container_name: listmonk-db
      restart: unless-stopped
      environment:
        POSTGRES_USER: listmonk
        POSTGRES_PASSWORD: "${DB_PASSWORD}"
        POSTGRES_DB: listmonk
      volumes:
        - ./pgdata:/var/lib/postgresql/data
env: |
  TZ=Etc/UTC
  ADMIN_USER=admin
  DB_PASSWORD={{DB_PASSWORD}}
  ADMIN_PASSWORD={{ADMIN_PASSWORD}}
proxy:
  service: listmonk
  port: 9000
  host: newsletter.example.com
  websocket: false
runbook:
  firstBoot: 'The schema does not exist yet — run the install command once (it creates the tables and the admin user from .env), then open port 9000 and log in.'
  backupPaths: ['./pgdata', './uploads']
  databaseType: 'PostgreSQL 16 in ./pgdata plus campaign media in ./uploads'
  gotcha:
    title: 'Start the database, then install the schema once'
    body: 'Unlike most images, listmonk does not create its own tables — it exits with "relation settings does not exist" until you install them. Run this after the first docker compose up: it starts Postgres only, then creates the tables and the admin user from .env.'
    cmd: "docker compose up -d listmonk-db && docker compose run --rm listmonk ./listmonk --install --yes"
---

### Before you start

- **The install step is mandatory and one-time.** `./listmonk --install --yes` creates the schema and
  the admin user from `LISTMONK_ADMIN_USER`/`PASSWORD` in `.env`. Run it after the database is up,
  before you expect the UI.
- Sending mail is *not* included: point `LISTMONK_app__from_email` at a real domain and configure
  SMTP under Settings. Without a verified sending domain, campaigns land in spam regardless of list
  quality.
- Bounces need the bounce mailbox configured (Settings → Bounces). Listmonk can only suppress
  hard-bounced addresses once it can read that inbox.

### Backups

`./pgdata` holds subscribers, campaigns and template history — the irreplaceable part. `./uploads`
holds campaign media. Both fit in a small archive; take it before every upgrade.
