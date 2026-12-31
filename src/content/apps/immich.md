---
title: Immich
tagline: 'Self-hosted Google Photos replacement with mobile auto-backup, face recognition, and map view. The most polished photo app in self-hosting, at the cost of needing a real database.'
category: 'Photos'
replaces: ['Google Photos', 'iCloud Photos', 'Amazon Photos']
featured: true
ram: '~2 GB'
ramMb: 2048
arch: ['amd64', 'arm64']
disk: '~3 GB + your library'
image: 'ghcr.io/immich-app/immich-server:release'
defaultPort: 2283
website: 'https://immich.app'
github: 'https://github.com/immich-app/immich'
docs: 'https://immich.app/docs/install/docker-compose'
verified: '2026-12-31'
version: 'release'
secrets:
  - key: DB_PASSWORD
    kind: password
    bytes: 28
    label: Postgres password
compose: |
  services:
    immich-server:
      image: ghcr.io/immich-app/immich-server:release
      container_name: immich-server
      restart: unless-stopped
      depends_on:
        - redis
        - database
      environment:
        TZ: "${TZ}"
        DB_HOSTNAME: database
        DB_USERNAME: immich
        DB_PASSWORD: "${DB_PASSWORD}"
        DB_DATABASE_NAME: immich
        REDIS_HOSTNAME: redis
      volumes:
        - ./library:/data
        - /etc/localtime:/etc/localtime:ro
      ports:
        - "2283:2283"

    immich-machine-learning:
      image: ghcr.io/immich-app/immich-machine-learning:release
      container_name: immich-machine-learning
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
      volumes:
        - ./model-cache:/cache

    redis:
      image: docker.io/valkey/valkey:8
      container_name: immich-redis
      restart: unless-stopped

    database:
      image: ghcr.io/immich-app/postgres:14-vectorchord0.4.3-pgvectors0.2.0
      container_name: immich-postgres
      restart: unless-stopped
      environment:
        POSTGRES_PASSWORD: "${DB_PASSWORD}"
        POSTGRES_USER: immich
        POSTGRES_DB: immich
        PGDATA: /var/lib/postgresql/data
      volumes:
        - ./db:/var/lib/postgresql/data
env: |
  TZ=Etc/UTC
  DB_PASSWORD={{DB_PASSWORD}}
proxy:
  service: immich-server
  port: 2283
  host: photos.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 2283 (or your proxy domain) and register the first account — the very first user becomes the server administrator. Then install the mobile app and point it at the same URL.'
  backupPaths:
    - './library'
    - './db'
  databaseType: 'PostgreSQL with VectorChord in ./db, original assets in ./library'
  gotcha:
    title: 'Redis/Valkey warns about memory overcommit'
    body: 'Valkey logs ''Memory overcommit must be enabled'' and background jobs can fail silently. Enable it on the host before the first start.'
    cmd: 'sudo sysctl -w vm.overcommit_memory=1'
---

### Before you start

- Four containers: web server, machine learning, Valkey (Redis) and Postgres with the
  VectorChord/pgvector extensions Immich needs for smart search. Give it **2 GB of RAM and 2 CPUs**
  before you upload a library — the ML container is the one that gets OOM-killed.
- The Postgres image is **not** stock Postgres. Use `ghcr.io/immich-app/postgres:…` exactly as
  written; plain `postgres:16` will fail on startup with missing extensions.

### First run

1. `docker compose up -d` and wait for `immich-server` to report healthy (first boot runs DB
   migrations, ~30 s).
2. Create the admin account at `https://photos.example.com`.
3. Install the mobile app, point it at your URL, and let it upload in the background — that is the
   whole point over a folder of JPEGs.

### Backups

Back up **both** `./library` (original assets) and `./db` (Postgres data directory). A simple
`pg_dump` of the `immich` database is faster to restore than the data directory, but assets in
`./library` are irreplaceable — copy them off-box.

Keep the database and library on local disk. Immich runs heavy Postgres queries on every timeline
scroll; over NFS the UI crawls.

### Reverse proxy

Sockets matter here: the upload progress and live notifications use WebSockets. Traefik and Caddy
both upgrade automatically, but Nginx Proxy Manager needs **Websockets Support** ticked on the proxy
host, and `client_max_body_size 0;` (or a big number) for large uploads.
