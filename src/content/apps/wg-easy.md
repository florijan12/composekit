---
title: wg-easy
tagline: 'WireGuard VPN with a web UI: create clients, scan a QR code, done. Gives you remote access to your LAN without exposing a single service to the internet.'
category: 'Networking'
replaces: ['Tailscale (self-hosted)', 'OpenVPN AS', 'ZeroTier']
ram: '~80 MB'
ramMb: 128
arch: ['amd64', 'arm64', 'armv7']
disk: '~100 MB'
image: 'ghcr.io/wg-easy/wg-easy:15'
defaultPort: 51821
website: 'https://github.com/wg-easy/wg-easy'
github: 'https://github.com/wg-easy/wg-easy'
docs: 'https://github.com/wg-easy/wg-easy/blob/master/README.md'
verified: '2026-12-31'
version: '15'
compose: |
  services:
    wg-easy:
      image: ghcr.io/wg-easy/wg-easy:15
      container_name: wg-easy
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        WG_HOST: "${WG_HOST}"
        PASSWORD_HASH: "${PASSWORD_HASH}"
        WG_PORT: "51820"
        WG_DEFAULT_DNS: "1.1.1.1"
      volumes:
        - ./wireguard:/etc/wireguard
        - /lib/modules:/lib/modules:ro
      ports:
        - "51820:51820/udp"
        - "51821:51821/tcp"
      cap_add:
        - NET_ADMIN
        - SYS_MODULE
      sysctls:
        net.ipv4.ip_forward: "1"
env: |
  TZ=Etc/UTC
  WG_HOST=vpn.example.com
  PASSWORD_HASH='CHANGE_ME_SEE_RUNBOOK'
proxy:
  service: wg-easy
  port: 51821
  host: vpn.example.com
  websocket: true
runbook:
  firstBoot: 'Set PASSWORD_HASH before starting, open port 51821, log in and click + New Client for a QR code. Then forward UDP 51820 on your router — without it the QR code scans but no tunnel ever comes up.'
  backupPaths: ['./wireguard']
  databaseType: 'Flat WireGuard .conf files plus clients.json in ./wireguard'
  gotcha:
    title: 'No login until PASSWORD_HASH is a bcrypt hash'
    body: 'The container refuses to start with a plain-text password. Generate the hash with the command below, then put it in .env wrapped in single quotes — double quotes or bare values let Compose interpolate the $ signs and the hash silently breaks.'
    cmd: "docker run --rm ghcr.io/wg-easy/wg-easy:15 wgpw 'your-password'"
---

### Before you start

- `PASSWORD_HASH` is **not** a plain password: it is a bcrypt hash. Generate it with the `wgpw`
  command shown above and store it in `.env` wrapped in **single quotes** so Compose does not
  interpolate the `$` signs.
- `WG_HOST` must be a hostname or IP that clients can reach from outside — usually your public
  IP or a DDNS name. Behind CGNAT there is nothing to forward; use a VPS relay instead of this
  stack.

### Network shape

- **51820/udp** — the WireGuard tunnel. Forward it on the router; never put it behind an HTTP proxy.
- **51821/tcp** — the admin UI. Safe to proxy, and the only port you should expose with TLS.

If you select Traefik/Caddy/NPM in the card above, the TCP mapping is dropped and the UDP one is
kept deliberately — a proxy cannot carry UDP.

### Backups

`./wireguard` holds the server keys, `wg0.conf` and every client config. Treat it like a secret:
whoever has that folder can join your network. No database engine — just files.
