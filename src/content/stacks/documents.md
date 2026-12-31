---
title: Documents
tagline: 'Paperless-ngx for the archive, Stirling PDF for the jobs you do once and throw away. One box, every document that used to live in a shoebox.'
apps: ['paperless-ngx', 'stirling-pdf']
useCase: 'Documents'
ram: '~2.5 GB'
ramMb: 2560
arch: ['amd64', 'arm64']
disk: '~3.5 GB + documents'
verified: '2026-12-31'
secrets:
  - key: DB_PASSWORD
    kind: password
    bytes: 28
    label: Postgres password
  - key: SECRET_KEY
    kind: base64
    bytes: 48
    label: Django secret key
  - key: ADMIN_PASSWORD
    kind: password
    bytes: 24
    label: Paperless admin password
compose: |
  services:
    broker:
      image: docker.io/library/redis:7
      container_name: paperless-broker
      restart: unless-stopped
      volumes:
        - ./paperless/redisdata:/data

    database:
      image: docker.io/library/postgres:16
      container_name: paperless-db
      restart: unless-stopped
      environment:
        POSTGRES_DB: paperless
        POSTGRES_USER: paperless
        POSTGRES_PASSWORD: "${DB_PASSWORD}"
      volumes:
        - ./paperless/pgdata:/var/lib/postgresql/data

    webserver:
      image: ghcr.io/paperless-ngx/paperless-ngx:latest
      container_name: paperless
      restart: unless-stopped
      depends_on:
        - broker
        - database
      environment:
        TZ: "${TZ}"
        PAPERLESS_REDIS: redis://broker:6379
        PAPERLESS_DBHOST: database
        PAPERLESS_DBUSER: paperless
        PAPERLESS_DBPASS: "${DB_PASSWORD}"
        PAPERLESS_DBNAME: paperless
        PAPERLESS_SECRET_KEY: "${SECRET_KEY}"
        PAPERLESS_URL: "${APP_URL}"
        PAPERLESS_TIME_ZONE: "${TZ}"
        PAPERLESS_OCR_LANGUAGE: eng
        PAPERLESS_ADMIN_USER: admin
        PAPERLESS_ADMIN_PASSWORD: "${ADMIN_PASSWORD}"
      volumes:
        - ./paperless/data:/usr/src/paperless/data
        - ./paperless/media:/usr/src/paperless/media
        - ./paperless/export:/usr/src/paperless/export
        - ./paperless/consume:/usr/src/paperless/consume
      ports:
        - "8000:8000"

    stirling-pdf:
      image: stirlingtools/stirling-pdf:latest
      container_name: stirling-pdf
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        DOCKER_ENABLE_SECURITY: "false"
        LANGS: en_GB
      volumes:
        - ./stirling/tessdata:/usr/share/tessdata
        - ./stirling/configs:/configs
        - ./stirling/logs:/logs
      ports:
        - "8080:8080"
env: |
  APP_URL=https://docs.example.com
  TZ=Etc/UTC
  DB_PASSWORD={{DB_PASSWORD}}
  SECRET_KEY={{SECRET_KEY}}
  ADMIN_PASSWORD={{ADMIN_PASSWORD}}
proxy:
  service: webserver
  port: 8000
  host: docs.example.com
  websocket: false
---

### What each one is for

**Paperless-ngx** is the archive: everything you must keep and find again — contracts, invoices, tax
filings, warranties. It OCRs on ingest, so a scanned 1998 receipt becomes searchable text.

**Stirling PDF** is the workbench: merge these two scans, split this appendix, compress this 40 MB
export before emailing it, sign and stamp. It stores nothing — upload, transform, download.

That division matters. Do not file working documents into Paperless "just in case": the archive stays
useful only if everything in it is something you would keep for years.

### Before you start

- Four containers and about 2.5 GB of RAM in total. On a 2 GB box, drop Stirling and point the same
  hostname at it later; Paperless alone is happy in 1.5 GB.
- `PAPERLESS_URL` and `PAPERLESS_OCR_LANGUAGE` are both set at first boot. Changing the OCR language
  later does not re-process existing documents.
- Put `./paperless/media` on a real disk, not an SD card. It grows with every document and is the one
  folder you cannot regenerate.

### First run

1. `docker compose up -d`. Paperless runs its migrations for ~30 s on the first boot; watch
   `docker compose logs -f webserver` until it reports ready.
2. Log in at `https://docs.example.com` with `admin` and the generated password, then change it.
3. Drop a PDF into `./paperless/consume`, confirm it appears with OCR text, then set up your real
   intake — scanner upload, mail rule, or the API.

### Backups

Three things: `./paperless/media` (originals), `./paperless/data` (index and config), `./paperless/pgdata`.
The supported way is `docker compose exec webserver document_exporter ../export`, which writes a
re-importable archive — schedule that and copy `./export` off the box. Stirling has no state worth
backing up beyond its tessdata/config folders.
