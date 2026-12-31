---
title: Kavita
tagline: 'Digital library for EPUBs, PDFs, comics and manga with a fast web reader, reading progress sync and OPDS for Kobo, Kindle and KOReader.'
category: 'Books'
replaces: ['Kindle Unlimited', 'Comixology', 'Google Play Books']
ram: '~200 MB'
ramMb: 256
arch: ['amd64', 'arm64']
disk: '~700 MB + your books'
image: 'jvmilazz0/kavita:latest'
defaultPort: 5000
website: 'https://www.kavitareader.com'
github: 'https://github.com/Kareadita/Kavita'
docs: 'https://wiki.kavitareader.com/guides/install/docker'
verified: '2026-12-31'
version: 'latest'
compose: |
  services:
    kavita:
      image: jvmilazz0/kavita:latest
      container_name: kavita
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
      volumes:
        - ./config:/kavita/config
        - /srv/media/books:/books:ro
      ports:
        - "5000:5000"
env: |
  TZ=Etc/UTC
proxy:
  service: kavita
  port: 5000
  host: books.example.com
  websocket: false
runbook:
  firstBoot: 'Open port 5000, register the admin account, then add a library pointing at /books and pick the content type (Manga, Comic, Book) — the type decides how pages are parsed.'
  backupPaths: ['./config']
  databaseType: 'SQLite database inside ./config (skip ./config/cache)'
  gotcha:
    title: 'Loose files in the library root are ignored'
    body: 'Kavita expects one folder per series or book under the library root. A directory full of flat .epub files scans to nothing, which looks like a broken mount.'
    cmd: 'mkdir -p /srv/media/books/Series-Name'
---

### Before you start

- **Folder shape matters.** Each series (or standalone book) gets its own folder under the
  library root; the folder name becomes the series name. `Special` issue-numbered files are parsed
  from the filenames inside it.
- Choose the **library type** carefully on creation: `Manga`, `Comic` and `Book` use different
  parsers. Switching later means re-adding the library and losing read progress for it.
- OPDS is built in (Settings → OPDS) — that is what Kobo, KOReader and most e-readers use. Kindle
  needs a conversion step; Kavita's docs cover the send-to-kindle path.

### Backups

`./config` holds `kavita.db` (users, series metadata, read progress) plus the generated covers.
`./config/cache` is regenerable and can be excluded from backups. Your book files are separate —
back them up only if they are not replaceable.
