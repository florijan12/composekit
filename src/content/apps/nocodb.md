---
title: NocoDB
tagline: 'Airtable-style spreadsheet UI over any SQL database. Grids, forms, kanban and a REST API from one container — with SQLite if you do not have a database yet.'
category: 'Data'
replaces: ['Airtable', 'Google Sheets (as a database)', 'Notion databases']
ram: '~250 MB'
ramMb: 384
arch: ['amd64', 'arm64']
disk: '~600 MB + your tables'
image: 'nocodb/nocodb:latest'
defaultPort: 8080
website: 'https://nocodb.com'
github: 'https://github.com/nocodb/nocodb'
docs: 'https://nocodb.com/docs/product-docs'
verified: '2026-12-31'
version: 'latest'
secrets:
  - key: JWT_SECRET
    kind: hex
    bytes: 32
    label: Session signing key
compose: |
  services:
    nocodb:
      image: nocodb/nocodb:latest
      container_name: nocodb
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        NC_AUTH_JWT_SECRET: "${JWT_SECRET}"
        NC_DISABLE_TELEMETRY: "true"
      volumes:
        - ./data:/usr/app/data
      ports:
        - "8080:8080"
env: |
  TZ=Etc/UTC
  JWT_SECRET={{JWT_SECRET}}
proxy:
  service: nocodb
  port: 8080
  host: tables.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 8080 and create the first account — it becomes the super admin. Then create a base and either use the built-in SQLite or point NocoDB at an existing Postgres/MySQL database.'
  backupPaths: ['./data']
  databaseType: 'SQLite database inside ./data by default (or an external Postgres/MySQL)'
  gotcha:
    title: 'Changing NC_AUTH_JWT_SECRET logs everyone out'
    body: 'The secret signs session tokens. Regenerating it (or letting it change between starts) is safe for the data but invalidates every active session, including API tokens tied to the UI session.'
---

### Before you start

- NocoDB boots with **SQLite** under `./data`. That is fine for a few tables and a handful of users;
  switch to Postgres by setting `NC_DB` once you care about concurrent writes.
- Set `NC_AUTH_JWT_SECRET` explicitly. Without it the container generates one per start, and every
  restart silently invalidates all sessions.
- The UI port is **8080** inside the container; NocoDB's own docs sometimes show `8080` mapped to
  `8080` — keep the mapping as published here.

### Backups

`./data` contains the SQLite database and uploaded attachments. With an external database, the
database needs its own `pg_dump`/`mysqldump` and only attachments live here.
