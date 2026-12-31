---
title: Uptime Kuma
tagline: 'Self-hosted uptime monitor with a genuinely nice UI: HTTP/TCP/ping checks, status pages, and 90+ notification integrations.'
category: 'Monitoring'
replaces: ['UptimeRobot', 'Pingdom', 'BetterStack']
featured: true
ram: '~150 MB'
ramMb: 200
arch: ['amd64', 'arm64', 'armv7']
disk: '~300 MB'
image: 'louislam/uptime-kuma:1'
defaultPort: 3001
website: 'https://uptime.kuma.pet'
github: 'https://github.com/louislam/uptime-kuma'
docs: 'https://github.com/louislam/uptime-kuma/wiki'
verified: '2026-12-31'
version: '1'
compose: |
  services:
    uptime-kuma:
      image: louislam/uptime-kuma:1
      container_name: uptime-kuma
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        UPTIME_KUMA_DISABLE_FRAME_SAMEORIGIN: "1"
      volumes:
        - ./data:/app/data
      ports:
        - "3001:3001"
env: |
  TZ=Etc/UTC
proxy:
  service: uptime-kuma
  port: 3001
  host: status.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 3001 and create the admin account immediately — the setup screen is open to anyone until the first user exists. Then add monitors and one notification channel.'
  backupPaths:
    - './data'
  databaseType: 'Single SQLite database plus uploaded icons in ./data'
  gotcha:
    title: 'Monitor internal addresses, not public URLs'
    body: 'Point checks at http://service:port over the Docker network. Monitoring the public hostname means a broken proxy takes down your alerting at the same moment it takes down the service.'
---

### Before you start

- Pin the **major** tag (`:1`) rather than `:latest`. Kuma occasionally ships a breaking migration
  between majors, and the `:1` tag keeps you on a tested line while still getting patches.
- Everything — SQLite database, uploaded icons, certificates — lives in `/app/data`. Nothing else
  in the container is worth keeping.

### First run

1. `docker compose up -d`, open `http://<host>:3001`.
2. Create the admin account immediately; until you do, the setup screen is open to anyone who
   reaches the port.
3. Add a monitor, then wire a notification (ntfy, Gotify, Telegram and Email are the usual picks).

### What to monitor

Monitor the **internal** addresses, not the public ones — `http://immich-server:2283`, not
`https://photos.example.com`, unless you actually want to know about DNS/TLS failures too. Running
Kuma on the public hostname means a broken proxy takes down your alerting with it.

### Backups

`./data` is the whole app. Copy it while the container is stopped, or `docker exec` a
`sqlite3 /app/data/kuma.db ".backup /app/data/backup.db"` for a hot copy.
