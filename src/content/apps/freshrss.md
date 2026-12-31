---
title: FreshRSS
tagline: 'Self-hosted RSS aggregator with a real API, so every mobile reader works with it. Pulls hundreds of feeds on a schedule and keeps the history on your disk.'
category: 'News'
replaces: ['Feedly', 'Inoreader', 'NewsBlur']
ram: '~120 MB'
ramMb: 160
arch: ['amd64', 'arm64', 'armv7']
disk: '~600 MB'
image: 'freshrss/freshrss:latest'
defaultPort: 8080
website: 'https://freshrss.org'
github: 'https://github.com/FreshRSS/FreshRSS'
docs: 'https://freshrss.github.io/FreshRSS/en/'
verified: '2026-12-31'
version: 'latest'
compose: |
  services:
    freshrss:
      image: freshrss/freshrss:latest
      container_name: freshrss
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        CRON_MIN: "*/20"
      volumes:
        - ./data:/var/www/FreshRSS/data
        - ./extensions:/var/www/FreshRSS/extensions
      ports:
        - "8080:80"
env: |
  TZ=Etc/UTC
proxy:
  service: freshrss
  port: 80
  host: rss.example.com
  websocket: false
runbook:
  firstBoot: 'On the install screen choose SQLite (no external database needed), create the admin user, then enable API access under Settings → Authentication so mobile readers can connect.'
  backupPaths: ['./data', './extensions']
  databaseType: 'SQLite database in ./data/users plus downloaded favicons and cache'
  gotcha:
    title: 'Feeds only refresh if cron runs'
    body: 'CRON_MIN in the environment starts the built-in scheduler every 20 minutes. Without it (or a host cron hitting app/actualize_script.php) feeds stay stale and the UI looks frozen.'
---

### Before you start

- Pick **SQLite** on the install screen. Postgres and MySQL work, but they double the RAM for a
  personal feed reader.
- The `freshrss/freshrss` image bundles its scheduler: `CRON_MIN` is parsed on start, so changing
  it needs a restart, not just a save.
- Enable **Allow API access** — without it the Fever/Google Reader endpoints stay off and Reeder,
  NetNewsWire and FeedMe cannot connect.

### Backups

`./data` contains the users folder, each with its own SQLite database, feed cache and favicons.
`./extensions` holds any themes or extensions you installed. Both are small; back them up together.
