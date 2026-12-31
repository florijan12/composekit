---
title: '1 GB VPS starter'
tagline: 'Three services a 1 GB box can actually run together: a password manager, a bookmark index and an uptime monitor — with room left for a reverse proxy.'
apps: ['vaultwarden', 'linkding', 'uptime-kuma']
useCase: '1 GB VPS'
ram: '~300 MB'
ramMb: 320
arch: ['amd64', 'arm64']
disk: '~1 GB'
verified: '2026-12-31'
secrets:
  - key: ADMIN_TOKEN
    kind: password
    bytes: 32
    label: Vaultwarden admin token
  - key: LINKDING_PASSWORD
    kind: password
    bytes: 24
    label: Linkding superuser password
compose: |
  services:
    vaultwarden:
      image: vaultwarden/server:latest
      container_name: vaultwarden
      restart: unless-stopped
      environment:
        DOMAIN: "${VAULT_URL}"
        ADMIN_TOKEN: "${ADMIN_TOKEN}"
        SIGNUPS_ALLOWED: "false"
        TZ: "${TZ}"
      volumes:
        - ./vaultwarden/data:/data
      ports:
        - "8080:80"

    linkding:
      image: sissbruecker/linkding:latest
      container_name: linkding
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        LD_SUPERUSER_NAME: "${LINKDING_USER}"
        LD_SUPERUSER_PASSWORD: "${LINKDING_PASSWORD}"
        LD_CSRF_TRUSTED_ORIGINS: "${LINKS_URL}"
      volumes:
        - ./linkding/data:/etc/linkding/data
      ports:
        - "9090:9090"

    uptime-kuma:
      image: louislam/uptime-kuma:1
      container_name: uptime-kuma
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        UPTIME_KUMA_DISABLE_FRAME_SAMEORIGIN: "1"
      volumes:
        - ./uptime-kuma/data:/app/data
      ports:
        - "3001:3001"
env: |
  VAULT_URL=https://vault.example.com
  LINKS_URL=https://links.example.com
  LINKDING_USER=admin
  TZ=Etc/UTC
  ADMIN_TOKEN={{ADMIN_TOKEN}}
  LINKDING_PASSWORD={{LINKDING_PASSWORD}}
proxy:
  service: vaultwarden
  port: 80
  host: vault.example.com
  websocket: false
---

### Why these three

They cover the three things you miss within a week of leaving a cloud account: passwords,
bookmarks and "is anything down?". All three are single-container, SQLite-backed, and together
they idle around 300 MB — the rest of a 1 GB box goes to the OS, Docker and your proxy.

| Service | Idle RAM | Port | Storage |
| --- | --- | --- | --- |
| Vaultwarden | ~50 MB | 8080 | `./vaultwarden/data` |
| Linkding | ~80 MB | 9090 | `./linkding/data` |
| Uptime Kuma | ~150 MB | 3001 | `./uptime-kuma/data` |

### Proxy setup

Three hostnames, three proxy hosts, same pattern. In Traefik, add the labels block from the tabs
above under each **service** and change `vaultwarden` to `linkding` / `uptime-kuma`. In Caddy, one
block per hostname:

```
vault.example.com  { reverse_proxy vaultwarden:80 }
links.example.com  { reverse_proxy linkding:9090 }
status.example.com { reverse_proxy uptime-kuma:3001 }
```

Bring the proxy and this stack onto the same Docker network first — otherwise Traefik cannot resolve
the container names.

### Operational notes

- `SIGNUPS_ALLOWED=false` is already set on Vaultwarden: create your account **before** you apply it,
  or temporarily flip it to `true`, register, then flip back.
- Point Uptime Kuma at the internal ports (`http://vaultwarden:80`), not the public URLs — a broken
  proxy should not take your alerting down with it.
- One nightly `tar -czf` of the whole stack directory is a complete backup. Restore is `down`, copy
  the folder back, `up`.
