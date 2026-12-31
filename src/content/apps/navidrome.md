---
title: Navidrome
tagline: 'Personal music streaming that speaks Subsonic, so Symfonium, Amperfy and Sonixd all work. Indexes your FLAC/MP3 folder and streams in ~50 MB of RAM.'
category: 'Music'
replaces: ['Spotify', 'Apple Music', 'Tidal']
featured: true
ram: '~50 MB'
ramMb: 96
arch: ['amd64', 'arm64', 'armv7']
disk: '~150 MB + your library'
image: 'deluan/navidrome:latest'
defaultPort: 4533
website: 'https://www.navidrome.org'
github: 'https://github.com/navidrome/navidrome'
docs: 'https://www.navidrome.org/docs/installation/docker/'
verified: '2026-12-31'
version: 'latest'
compose: |
  services:
    navidrome:
      image: deluan/navidrome:latest
      container_name: navidrome
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        ND_SCANSCHEDULE: "1h"
        ND_LOGLEVEL: "info"
        ND_SESSIONTIMEOUT: "24h"
      volumes:
        - ./data:/data
        - /srv/media/music:/music:ro
      ports:
        - "4533:4533"
env: |
  TZ=Etc/UTC
proxy:
  service: navidrome
  port: 4533
  host: music.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 4533 and create the admin account — the first user registered owns the server. Then point a Subsonic client (Symfonium, Amperfy, play:Sub) at the same URL.'
  backupPaths: ['./data']
  databaseType: 'Single SQLite database plus a thumbnail cache in ./data'
  gotcha:
    title: 'Create the music folder before the first boot'
    body: 'If Docker creates /srv/media/music itself, the folder ends up owned by root and the container cannot read your files — the scan finds zero tracks with no obvious error. Make the folder yourself first, then copy albums in.'
    cmd: 'mkdir -p /srv/media/music && sudo chown -R 1000:1000 /srv/media/music'
---

### Before you start

- **Mount the music read-only.** Navidrome never needs to write to your collection, and `:ro`
  stops a bad tag-editing plugin from touching the originals.
- `ND_SCANSCHEDULE` is Go duration syntax (`1h`, `30m`, `0` to disable). A full scan of 50k tracks
  takes a few minutes; incremental scans after that are seconds.
- The first user becomes admin and new registrations stay open until you turn them off in
  **Settings → Users**.

### Clients

Navidrome implements the Subsonic/OpenSubsonic API, so the official app is optional: Symfonium
(Android), Amperfy/play:Sub (iOS), Sonixd and Supersonic (desktop) all connect with the server URL
and your login.

### Backups

`./data` holds `navidrome.db` (playlists, users, play counts, favourites) and the artwork cache.
The music itself is yours — back it up separately; restoring `./data` alone brings back the library
state once the scan runs.
