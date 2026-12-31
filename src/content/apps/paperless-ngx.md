---
title: Paperless-ngx
tagline: 'Scan, OCR and index every document you own. Full-text search across mail, receipts and contracts, with tags, correspondents and a mail-drop import.'
category: 'Documents'
replaces: ['Evernote', 'DEVONthink', 'Dropbox Paper chaos']
ram: '~1.5 GB'
ramMb: 1536
arch: ['amd64', 'arm64']
disk: '~2 GB + documents'
image: 'ghcr.io/paperless-ngx/paperless-ngx:latest'
defaultPort: 8000
website: 'https://docs.paperless-ngx.com'
github: 'https://github.com/paperless-ngx/paperless-ngx'
docs: 'https://docs.paperless-ngx.com/setup/'
verified: '2026-12-31'
version: 'latest'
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
    label: Initial admin password
compose: |
  services:
    broker:
      image: docker.io/library/redis:7
      container_name: paperless-broker
      restart: unless-stopped
      volumes:
        - ./redisdata:/data

    database:
      image: docker.io/library/postgres:16
      container_name: paperless-db
      restart: unless-stopped
      environment:
        POSTGRES_DB: paperless
        POSTGRES_USER: paperless
        POSTGRES_PASSWORD: "${DB_PASSWORD}"
      volumes:
        - ./pgdata:/var/lib/postgresql/data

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
        - ./data:/usr/src/paperless/data
        - ./media:/usr/src/paperless/media
        - ./export:/usr/src/paperless/export
        - ./consume:/usr/src/paperless/consume
      ports:
        - "8000:8000"
env: |
  APP_URL=https://paperless.example.com
  TZ=Etc/UTC
  DB_PASSWORD={{DB_PASSWORD}}
  SECRET_KEY={{SECRET_KEY}}
  ADMIN_PASSWORD={{ADMIN_PASSWORD}}
proxy:
  service: webserver
  port: 8000
  host: paperless.example.com
  websocket: false
runbook:
  firstBoot: 'Log in on port 8000 with PAPERLESS_ADMIN_USER (admin) and the generated ADMIN_PASSWORD from the .env tab, then change the password. Drop a PDF into ./consume to test the OCR pipeline.'
  backupPaths:
    - './data'
    - './media'
    - './pgdata'
  databaseType: 'PostgreSQL in ./pgdata, originals and thumbnails in ./media'
  gotcha:
    title: 'PAPERLESS_URL must be the public URL before you import'
    body: 'Links in emails, API responses and the scanner callbacks are built from PAPERLESS_URL. Importing documents with the wrong value bakes broken links into the archive; set it first, then import.'
---

### Before you start

- Three containers. `PAPERLESS_URL` must be the full public URL including the scheme, otherwise
  links in emails and the API's download URLs point at `localhost`.
- Pick `PAPERLESS_OCR_LANGUAGE` now. It is a `+`-joined Tesseract language list (`eng+deu`), and
  each language adds ~30 MB to the image. Changing it later means re-running OCR manually.

### The import workflow

1. Drop a PDF into `./consume` — it gets OCR'd, thumbnailed and indexed within seconds.
2. Better long-term: set up an email account in **Settings → Mail** and forward receipts there, or
   point your scanner's "scan to SMB" at `./consume`.
3. Use **tags + correspondents + document types** consistently from day one. Retro-tagging 2,000
   documents by hand is the reason people abandon Paperless.

### Backups

Three folders matter: `./media` (the originals and thumbnails), `./data` (index, SQLite not used
here but config lives there) and `./pgdata`. The supported path is the built-in exporter
(`docker compose exec webserver document_exporter ../export`) which produces a re-importable
archive — run it on a schedule and copy `./export` off-box.

### Resource notes

OCR is CPU- and RAM-hungry on big scans; 1.5 GB is a realistic floor for a 100-page batch.
`PAPERLESS_OCR_THREADS` (default: all cores) is the knob if the box gets sluggish mid-import.
