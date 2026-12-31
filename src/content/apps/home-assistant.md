---
title: Home Assistant
tagline: 'Local-first home automation: 2,000+ integrations, automations in YAML or the visual editor, and no cloud account in the loop. Runs happily on a Pi or a mini PC.'
category: 'Smart home'
replaces: ['SmartThings', 'Apple Home hub', 'Homey Pro']
featured: true
ram: '~700 MB'
ramMb: 1024
arch: ['amd64', 'arm64']
disk: '~2 GB + recorder DB'
image: 'ghcr.io/home-assistant/home-assistant:stable'
defaultPort: 8123
website: 'https://www.home-assistant.io'
github: 'https://github.com/home-assistant/core'
docs: 'https://www.home-assistant.io/installation/'
verified: '2026-12-31'
version: 'stable'
compose: |
  services:
    homeassistant:
      image: ghcr.io/home-assistant/home-assistant:stable
      container_name: homeassistant
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
      volumes:
        - ./config:/config
        - /etc/localtime:/etc/localtime:ro
      ports:
        - "8123:8123"
      # Host networking gives better device discovery but cannot be combined
      # with a Docker network, so it is off while a reverse proxy is in use.
      # network_mode: host
env: |
  TZ=Etc/UTC
proxy:
  service: homeassistant
  port: 8123
  host: ha.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 8123 and wait ~60 seconds on the very first start — it downloads and initialises. Then create the owner account and let it auto-discover devices on the LAN.'
  backupPaths: ['./config']
  databaseType: 'SQLite recorder database plus YAML in ./config'
  gotcha:
    title: 'Reverse proxy login fails with 400 Bad Request'
    body: 'With Traefik, Caddy or Nginx Proxy Manager in front, Home Assistant rejects sign-in unless it trusts the proxy. Add the lines below to configuration.yaml and restart the container.'
    cmd: "printf 'http:\\n  use_x_forwarded_for: true\\n  trusted_proxies:\\n    - 172.16.0.0/12\\n' >> config/configuration.yaml"
---

### Before you start

- **Host networking vs. proxy.** The official install uses `network_mode: host` for mDNS and
  UPnP discovery. That mode cannot be attached to a Docker network, so this template publishes
  port 8123 instead — discovery of some devices (Chromecast, HomeKit) will be less reliable.
  If you need host mode, remove the `ports:` block, uncomment `network_mode`, and drop the proxy.
- `trusted_proxies` must include the proxy's Docker network range or every login attempt returns
  400. Add `use_x_forwarded_for: true` at the same time.

### First boot

The first container start is slow — it unpacks the frontend and creates `./config` (60–120 s on a
Pi). The UI returning `502` for the first minute is normal.

### Backups

`./config` is everything: `configuration.yaml`, integrations, the SQLite recorder database. Copy it
while the container is stopped, or take the built-in **Settings → System → Backups** snapshot
(which can also save to a network share). Never restore a backup from a newer version.
