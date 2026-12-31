---
title: Jellyfin
tagline: 'Free media server for movies, TV and music. Metadata, transcoding, user profiles and apps for every TV — no account, no telemetry, no licensing.'
category: 'Media'
replaces: ['Plex Pass', 'Netflix (for your own library)', 'Emby Premiere']
featured: true
ram: '~600 MB'
ramMb: 1024
arch: ['amd64', 'arm64', 'armv7']
disk: '~1.5 GB'
image: 'jellyfin/jellyfin:latest'
defaultPort: 8096
website: 'https://jellyfin.org'
github: 'https://github.com/jellyfin/jellyfin'
docs: 'https://jellyfin.org/docs/general/installation/container'
verified: '2026-12-31'
version: 'latest'
compose: |
  services:
    jellyfin:
      image: jellyfin/jellyfin:latest
      container_name: jellyfin
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        JELLYFIN_PublishedServerUrl: "${APP_URL}"
      volumes:
        - ./config:/config
        - ./cache:/cache
        - /srv/media:/media:ro
      ports:
        - "8096:8096"
        # Uncomment on Intel/AMD hosts for hardware transcoding:
        # devices:
        #   - /dev/dri:/dev/dri
env: |
  APP_URL=http://jellyfin.example.com
  TZ=Etc/UTC
proxy:
  service: jellyfin
  port: 8096
  host: media.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 8096 and finish the setup wizard: language, admin user, then add a library pointing at /media. The first scan of a large library takes a while.'
  backupPaths:
    - './config'
  databaseType: 'SQLite database, users and library metadata in ./config (./cache is regenerable)'
  gotcha:
    title: 'Libraries scan to zero items when permissions block the container'
    body: 'Jellyfin runs as the container user. If /srv/media is not readable by that UID the scan completes with no items and no error. Check ownership first, then rescan.'
    cmd: 'id -u && ls -ld /srv/media'
---

### Before you start

- `/srv/media` in the template is a **host path**, not a folder next to the compose file. Point it
  at wherever your media actually lives, and keep it `:ro` — Jellyfin has no business writing to
  your library.
- `JELLYFIN_PublishedServerUrl` is what the server advertises to clients on the LAN. Set it to your
  public URL if you access Jellyfin from outside, otherwise leave it and let auto-discovery work
  at home.

### First run

1. `docker compose up -d`, open `http://<host>:8096` and run the setup wizard.
2. Add a library, mark the content type correctly (Movies vs. Shows changes the metadata provider).
3. Name folders the way the scrapers expect: `Movie Name (2019)/Movie Name (2019).mkv`. Fixing
   names afterwards means a full library rescan.

### Hardware transcoding

Software transcoding one 4K stream will pin every core on a small box. On Intel/AMD with an iGPU,
uncomment the `devices:` block, add the container user to the `render` group, and enable
**Hardware acceleration → VAAPI** in the dashboard. On a Raspberry Pi, use `jellyfin/jellyfin:latest`
with `linux/arm64` and skip transcoding entirely — direct play only.

### Backups

`./config` is the whole instance: users, watch state, library definitions and metadata overrides.
`./cache` is regenerable. Back up `./config` before every major upgrade.
