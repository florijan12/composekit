---
title: Memos
tagline: 'Lightweight, self-hosted memo hub — plain-text notes with tags, Markdown and an API. Runs in 50 MB and syncs to a phone client, like a private Google Keep.'
category: 'Notes'
replaces: ['Google Keep', 'Apple Notes', 'Simplenote']
ram: '~50 MB'
ramMb: 96
arch: ['amd64', 'arm64', 'armv7']
disk: '~100 MB'
image: 'neosmemo/memos:stable'
defaultPort: 5230
website: 'https://usememos.com'
github: 'https://github.com/usememos/memos'
docs: 'https://www.usememos.com/docs'
verified: '2026-12-31'
version: 'stable'
compose: |
  services:
    memos:
      image: neosmemo/memos:stable
      container_name: memos
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
      volumes:
        - ./data:/var/opt/memos
      ports:
        - "5230:5230"
env: |
  TZ=Etc/UTC
proxy:
  service: memos
  port: 5230
  host: notes.example.com
  websocket: false
runbook:
  firstBoot: 'Open port 5230 and register — the first account created becomes the instance host (admin). Then open Settings → My Account → Access Tokens to connect a mobile client.'
  backupPaths: ['./data']
  databaseType: 'Single SQLite database (memos_prod.db) plus uploaded resources in ./data'
  gotcha:
    title: 'The instance starts open to signups'
    body: 'Until the first account is created anyone who reaches the port can register and become the host. Register immediately after the first start, then disable registration under Settings → System.'
---

### Before you start

- `./data` holds the SQLite file **and** the uploaded attachments. Copying only the database
  leaves dangling image links.
- The image tag `stable` follows releases; pin a version (`neosmemo/memos:0.24`) if you would
  rather upgrade on your own schedule.

### Why it works on a Pi

Memos is a single Go binary with SQLite — around 40–60 MB of RSS. It is a good first service for
a Pi Zero 2 W or the cheapest VPS, and it does not need Redis or Postgres.
