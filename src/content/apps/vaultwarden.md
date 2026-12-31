---
title: Vaultwarden
tagline: 'Bitwarden-compatible password server in Rust. Gives you the paid Bitwarden features — 2FA, attachments, emergency access — inside 50 MB of RAM.'
category: 'Password managers'
replaces: ['1Password', 'Bitwarden Premium', 'LastPass']
featured: true
ram: '~50 MB'
ramMb: 64
arch: ['amd64', 'arm64', 'armv7']
disk: '~200 MB'
image: 'vaultwarden/server:latest'
defaultPort: 8080
website: 'https://github.com/dani-garcia/vaultwarden'
github: 'https://github.com/dani-garcia/vaultwarden'
docs: 'https://github.com/dani-garcia/vaultwarden/wiki'
verified: '2026-12-31'
version: '1.34'
secrets:
  - key: ADMIN_TOKEN
    kind: password
    bytes: 32
    label: Admin panel token
compose: |
  services:
    vaultwarden:
      image: vaultwarden/server:latest
      container_name: vaultwarden
      restart: unless-stopped
      environment:
        DOMAIN: "${APP_URL}"
        ADMIN_TOKEN: "${ADMIN_TOKEN}"
        SIGNUPS_ALLOWED: "true"
        TZ: "${TZ}"
      volumes:
        - ./data:/data
      ports:
        - "8080:80"
env: |
  APP_URL=https://vault.example.com
  TZ=Etc/UTC
  ADMIN_TOKEN={{ADMIN_TOKEN}}
proxy:
  service: vaultwarden
  port: 80
  host: vault.example.com
  websocket: false
runbook:
  firstBoot: 'Open your HTTPS domain and create the personal account first — the template ships SIGNUPS_ALLOWED "true" so registration works, then switch it to "false" in .env and restart. The admin panel is at /admin and uses ADMIN_TOKEN, not your login.'
  backupPaths:
    - './data'
  databaseType: 'Single SQLite database, attachments and RSA keys in ./data'
  gotcha:
    title: 'Browsers refuse the web vault over plain HTTP'
    body: 'The web vault does client-side crypto, which browsers only allow in a secure context. Accessing http://LAN-IP:8080 blocks registration and login until you put it behind a TLS proxy or use the mobile/desktop apps.'
---

### Before you start

- **HTTPS is not optional.** The web vault does client-side crypto, and browsers refuse
  `crypto.subtle` outside a secure context. Put this behind Caddy, Traefik or Nginx Proxy Manager
  first, or manage passwords only from the Bitwarden mobile/desktop apps.
- `DOMAIN` must be the **public** URL, with the scheme — `https://vault.example.com`, not
  `vault.example.com`. Get this wrong and invitation links and email notifications break.

### First run

1. `docker compose up -d`, then open `https://vault.example.com` and create the account.
2. Open `https://vault.example.com/admin`, paste the generated `ADMIN_TOKEN`, and set
   **SIGNUPS_ALLOWED=false** in the `.env`. Restart with `docker compose up -d` to apply.
3. Still in `/admin`, configure SMTP if you want email 2FA and invitations.

The admin panel is not a user account — it is a separate token-protected surface. Do not reuse the
token as your login password.

### Backups

Everything lives in `./data`: `db.sqlite3`, `attachments/`, `sends/`, `rsa_key*`. A nightly
`tar -czf` of that folder is a complete backup. Restoring is a `down`, copy the folder back, `up`.

### Resource notes

The image idles at 30–50 MB RSS. It is genuinely happy on a 1 GB VPS next to a few other services,
but the SQLite file is written on every save, so avoid network-backed volumes (NFS/SMB) for `./data`.
