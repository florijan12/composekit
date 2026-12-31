---
title: Actual Budget
tagline: 'Envelope-budgeting app that feels like a native import of YNAB: bank sync via GoCardless, rules engine, reports, and multi-device sync from a tiny Node server.'
category: 'Finance'
replaces: ['YNAB', 'Mint', 'Money Dashboard']
ram: '~200 MB'
ramMb: 256
arch: ['amd64', 'arm64']
disk: '~300 MB'
image: 'docker.io/actualbudget/actual-server:latest'
defaultPort: 5006
website: 'https://actualbudget.org'
github: 'https://github.com/actualbudget/actual'
docs: 'https://actualbudget.org/docs/install/docker/'
verified: '2026-12-31'
version: 'latest'
compose: |
  services:
    actual_server:
      image: docker.io/actualbudget/actual-server:latest
      container_name: actual_server
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
      volumes:
        - ./data:/data
      ports:
        - "5006:5006"
env: |
  TZ=Etc/UTC
proxy:
  service: actual_server
  port: 5006
  host: budget.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 5006 (or your HTTPS domain), create a local budget file and set a server password under Settings -> Server. Then point the desktop and mobile apps at the same URL.'
  backupPaths:
    - './data'
  databaseType: 'SQLite budget files in ./data/server-files'
  gotcha:
    title: 'The server has no authentication of its own'
    body: 'Actual lets the client handle the password; the server just serves budget files over HTTP. Never expose port 5006 directly — always terminate TLS and add proxy-level auth.'
---

### Before you start

- The server has **no authentication of its own** — it serves the budget files over HTTP and lets
  the client handle the password. Never expose port 5006 directly to the internet; run it behind
  your proxy with TLS, and ideally behind the proxy's basic auth as well.
- Enable **Settings → Server → HTTPS** only if you are terminating TLS in the app. When a reverse
  proxy does TLS, leave it off and rely on the proxy.

### First run

1. `docker compose up -d`, open `https://budget.example.com` and create a local budget file.
2. **File → Settings → Sync** and set the server URL to your public URL so the mobile and desktop
   apps share the same file.
3. Add bank sync under **Settings → Bank sync** (GoCardless for EU/UK banks). It is a per-bank
   re-authorisation every 90 days — worth knowing before you build a workflow around it.

### Backups

`./data` contains `server-files/` (the budget files), `user-files/` and the account cache. Stop the
container and copy the folder; restoring is the same in reverse. Budget history is the one dataset
you cannot rebuild from memory, so put this on your backup schedule before you start using it.
