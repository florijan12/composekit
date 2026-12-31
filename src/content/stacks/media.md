---
title: Media server
tagline: 'Movies, audiobooks, music and comics from one /srv/media tree: four apps, four hostnames, one Compose file. Each one is also deployable on its own.'
apps: ['jellyfin', 'audiobookshelf', 'navidrome', 'kavita']
useCase: 'Media'
ram: '~2 GB'
ramMb: 1800
arch: ['amd64', 'arm64']
disk: '~4 GB + your media'
verified: '2026-12-31'
compose: |
  services:
    jellyfin:
      image: jellyfin/jellyfin:latest
      container_name: jellyfin
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        JELLYFIN_PublishedServerUrl: "${MEDIA_URL}"
      volumes:
        - ./jellyfin/config:/config
        - ./jellyfin/cache:/cache
        - /srv/media/movies:/movies:ro
        - /srv/media/tv:/tv:ro
      ports:
        - "8096:8096"

    audiobookshelf:
      image: ghcr.io/advplyr/audiobookshelf:latest
      container_name: audiobookshelf
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        AUDIOBOOKSHELF_UID: "${PUID}"
        AUDIOBOOKSHELF_GID: "${PGID}"
      volumes:
        - ./audiobookshelf/config:/config
        - ./audiobookshelf/metadata:/metadata
        - /srv/media/audiobooks:/audiobooks:ro
        - /srv/media/podcasts:/podcasts:ro
      ports:
        - "13378:80"

    navidrome:
      image: deluan/navidrome:latest
      container_name: navidrome
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        ND_SCANSCHEDULE: "1h"
        ND_LOGLEVEL: "info"
      volumes:
        - ./navidrome/data:/data
        - /srv/media/music:/music:ro
      ports:
        - "4533:4533"

    kavita:
      image: jvmilazz0/kavita:latest
      container_name: kavita
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
      volumes:
        - ./kavita/config:/kavita/config
        - /srv/media/books:/books:ro
      ports:
        - "5000:5000"
env: |
  MEDIA_URL=https://media.example.com
  TZ=Etc/UTC
  PUID=1000
  PGID=1000
proxy:
  service: jellyfin
  port: 8096
  host: media.example.com
---

### One media tree, four readers

Everything mounts the same `/srv/media` tree read-only, so a file lands once and every app that
cares about it can see it:

```
/srv/media
├── movies      → Jellyfin
├── tv          → Jellyfin
├── music       → Jellyfin (optional) + Navidrome
├── audiobooks  → Audiobookshelf
├── podcasts    → Audiobookshelf
└── books       → Kavita (one folder per series)
```

Each app keeps its own state under its own subfolder (`./jellyfin/config`, `./navidrome/data`, …),
so you can stop and delete one without touching the others.

### Hostnames

| App | Container port | Suggested name |
| --- | --- | --- |
| Jellyfin | 8096 | `media.example.com` |
| Audiobookshelf | 13378 | `books.example.com` |
| Navidrome | 4533 | `music.example.com` |
| Kavita | 5000 | `comics.example.com` |

The proxy tabs below configure **Jellyfin only** — it is the primary web service here. Add the same
labels (or one Caddy block per host) for the other three, or leave them on their published ports if
they stay on the LAN.

### Before you start

- **Create the folders before the first boot**, owned by your user. Docker creates missing bind
  sources as root and then half the apps cannot write their own state.
- `PUID`/`PGID` must match the owner of `/srv/media`, or Audiobookshelf and Navidrome scan to zero
  items with no error in the logs.
- Give it 2 GB. Jellyfin while transcoding is the one that will OOM; the other three idle at under
  100 MB each.

### Backups

Four state folders: `./jellyfin/config`, `./audiobookshelf/config` + `./audiobookshelf/metadata`,
`./navidrome/data`, `./kavita/config`. The media tree is yours and does not change when you update
containers, so back it up on its own schedule.
