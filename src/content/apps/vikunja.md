---
title: Vikunja
tagline: 'Todo app with real lists, labels, kanban and teams — plus native apps and CalDAV. Fast, single-binary, and it stores everything in SQLite by default.'
category: 'Productivity'
replaces: ['Todoist', 'TickTick', 'Microsoft To Do']
ram: '~120 MB'
ramMb: 192
arch: ['amd64', 'arm64']
disk: '~300 MB'
image: 'vikunja/vikunja:latest'
defaultPort: 3456
website: 'https://vikunja.io'
github: 'https://github.com/go-vikunja/vikunja'
docs: 'https://vikunja.io/docs/'
verified: '2026-12-31'
version: 'latest'
secrets:
  - key: JWT_SECRET
    kind: base64
    bytes: 48
    label: JWT signing secret
compose: |
  services:
    vikunja:
      image: vikunja/vikunja:latest
      container_name: vikunja
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        VIKUNJA_SERVICE_PUBLICURL: "${APP_URL}"
        VIKUNJA_SERVICE_JWTSECRET: "${JWT_SECRET}"
        VIKUNJA_DATABASE_TYPE: sqlite
        VIKUNJA_DATABASE_PATH: /db/vikunja.db
      volumes:
        - ./files:/app/vikunja/files
        - ./db:/db
      ports:
        - "3456:3456"
env: |
  APP_URL=https://tasks.example.com
  TZ=Etc/UTC
  JWT_SECRET={{JWT_SECRET}}
proxy:
  service: vikunja
  port: 3456
  host: tasks.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 3456, register the first account (it becomes the instance admin), then invite users or create your first project. Native apps and CalDAV use the same URL.'
  backupPaths: ['./db', './files']
  databaseType: 'SQLite database in ./db plus task attachments in ./files'
  gotcha:
    title: 'Set the public URL before you create links or send invites'
    body: 'VIKUNJA_SERVICE_PUBLICURL drives password-reset mails, API links and frontend calls. If it is wrong, resets deliver dead links and the CalDAV endpoint advertised to clients points at localhost.'
---

### Before you start

- `VIKUNJA_SERVICE_PUBLICURL` **must** be the full public URL (`https://tasks.example.com`), not a
  hostname. It is baked into mails and client endpoints.
- `VIKUNJA_SERVICE_JWTSECRET` signs sessions. Generate it once and keep it — rotating it logs every
  session out, including the mobile apps.
- SQLite is fine for personal use. Switch to Postgres only if you plan to run teams of dozens, in
  which case also set `VIKUNJA_DATABASE_HOST`.

### Backups

`./db/vikunja.db` is the database; `./files` holds attachments. Copy both with the container
stopped, or `sqlite3 .backup` for a hot copy of the database alone.
