---
title: Audiobookshelf
tagline: 'Self-hosted audiobook and podcast server with per-user progress sync, chapters, sleep timer and native mobile apps. Reads your existing folder as a library.'
category: 'Media'
replaces: ['Audible library', 'Plex Audiobooks', 'BookPlayer cloud']
ram: '~300 MB'
ramMb: 384
arch: ['amd64', 'arm64']
disk: '~600 MB + audiobooks'
image: 'ghcr.io/advplyr/audiobookshelf:latest'
defaultPort: 13378
website: 'https://www.audiobookshelf.org'
github: 'https://github.com/advplyr/audiobookshelf'
docs: 'https://www.audiobookshelf.org/docs'
verified: '2026-12-31'
version: 'latest'
compose: |
  services:
    audiobookshelf:
      image: ghcr.io/advplyr/audiobookshelf:latest
      container_name: audiobookshelf
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        AUDIOBOOKSHELF_UID: "${PUID}"
        AUDIOBOOKSHELF_GID: "${PGID}"
      volumes:
        - ./config:/config
        - ./metadata:/metadata
        - /srv/audiobooks:/audiobooks:ro
        - /srv/podcasts:/podcasts:ro
      ports:
        - "13378:80"
env: |
  TZ=Etc/UTC
  PUID=1000
  PGID=1000
proxy:
  service: audiobookshelf
  port: 80
  host: books.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 13378, create the root admin account, then add /audiobooks and /podcasts as libraries. Organise each book as one folder with its audio files inside — the scanner reads folder names, not file names.'
  backupPaths: ['./config', './metadata']
  databaseType: 'SQLite database in ./config (metadata, users, progress)'
  gotcha:
    title: 'Folder permissions decide whether libraries appear empty'
    body: 'The container runs as PUID:PGID. If your audiobook folders are owned by another user, the scan silently returns nothing — match the UID/GID to the folder owner and make the folders readable.'
    cmd: 'sudo chown -R 1000:1000 /srv/audiobooks /srv/podcasts'
---

### Before you start

- `./config` holds users, progress and the SQLite database; `./metadata` holds downloaded
  covers and chapter markers. Both must survive container upgrades.
- Point `AUDIOBOOKSHELF_UID`/`AUDIOBOOKSHELF_GID` at the owner of the media folders (`id -u`).
  A mismatch is the single most common reason a library scans to zero books.

### Backups

`./config` and `./metadata` are the state. The media folders are yours and rarely change —
back them up on your own schedule. Restoring is `down`, copy the two folders back, `up`.
