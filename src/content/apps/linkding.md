---
title: Linkding
tagline: 'Fast bookmark manager with full-text search, tags, auto-archiving of dead links, and a browser extension. A single Go binary and a SQLite file.'
category: 'Bookmarks'
replaces: ['Pocket', 'Raindrop.io', 'Pinboard']
ram: '~80 MB'
ramMb: 128
arch: ['amd64', 'arm64']
disk: '~200 MB'
image: 'sissbruecker/linkding:latest'
defaultPort: 9090
website: 'https://github.com/sissbruecker/linkding'
github: 'https://github.com/sissbruecker/linkding'
docs: 'https://linkding.link/install/'
verified: '2026-12-31'
version: 'latest'
secrets:
  - key: ADMIN_PASSWORD
    kind: password
    bytes: 24
    label: Superuser password
compose: |
  services:
    linkding:
      image: sissbruecker/linkding:latest
      container_name: linkding
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        LD_SUPERUSER_NAME: "${ADMIN_USER}"
        LD_SUPERUSER_PASSWORD: "${ADMIN_PASSWORD}"
        LD_CSRF_TRUSTED_ORIGINS: "${APP_URL}"
      volumes:
        - ./data:/etc/linkding/data
      ports:
        - "9090:9090"
env: |
  APP_URL=https://links.example.com
  TZ=Etc/UTC
  ADMIN_USER=admin
  ADMIN_PASSWORD={{ADMIN_PASSWORD}}
proxy:
  service: linkding
  port: 9090
  host: links.example.com
  websocket: false
runbook:
  firstBoot: 'Log in on port 9090 with ADMIN_USER and the generated ADMIN_PASSWORD from the .env tab. Then open Settings -> Integrations and copy the REST token for the browser extension.'
  backupPaths:
    - './data'
  databaseType: 'Single SQLite database in ./data'
  gotcha:
    title: 'The superuser is created once, on first boot only'
    body: 'LD_SUPERUSER_NAME/PASSWORD are read when the database is empty. Changing them later has no effect — use the admin UI or manage.py createsuperuser instead.'
---

### Before you start

- The `LD_SUPERUSER_*` variables only create the account **on first start**, when the database is
  empty. Changing them later does nothing — use the admin UI or `manage.py createsuperuser`.
- Add `LD_CSRF_TRUSTED_ORIGINS` with your public URL and scheme. Without it, forms fail with a
  CSRF error the moment you stop browsing over plain `http://localhost`.

### First run

1. `docker compose up -d`, open `https://links.example.com` and log in with the generated superuser
   credentials (visible in the `.env` tab).
2. Install the browser extension and paste your URL + API token from **Settings → Integrations**.
3. Tick **auto-tagging** and **auto-archiving** early; both are cheap now and brutal to backfill.

### Backups

`./data/db.sqlite3` plus `./data/assets/` (archived snapshots). Single file for the index, so a
`sqlite3 .backup` inside the running container is safe and consistent.
