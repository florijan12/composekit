---
title: AdGuard Home
tagline: 'Network-wide DNS sinkhole with a real query log and per-client rules. Blocks ads and trackers for every device on the LAN, including TVs and phones that ignore browser extensions.'
category: 'Networking'
replaces: ['Pi-hole', 'NextDNS', 'AdGuard DNS (cloud)']
ram: '~150 MB'
ramMb: 200
arch: ['amd64', 'arm64', 'armv7']
disk: '~300 MB'
image: 'adguard/adguardhome:latest'
defaultPort: 3000
website: 'https://adguard.com/adguard-home/overview.html'
github: 'https://github.com/AdguardTeam/AdGuardHome'
docs: 'https://adguard-dns.io/kb/adguard-home/getting-started/'
verified: '2026-12-31'
version: 'latest'
compose: |
  services:
    adguardhome:
      image: adguard/adguardhome:latest
      container_name: adguardhome
      restart: unless-stopped
      volumes:
        - ./work:/opt/adguardhome/work
        - ./conf:/opt/adguardhome/conf
      ports:
        - "53:53/tcp"
        - "53:53/udp"
        - "3000:3000/tcp"
env: |
  TZ=Etc/UTC
proxy:
  service: adguardhome
  port: 3000
  host: dns.example.com
  websocket: false
runbook:
  firstBoot: 'Open http://YOUR_IP:3000 (not port 80) for the setup wizard, then point your router DHCP DNS at this host. After the wizard the admin UI moves to port 80 unless you change it.'
  backupPaths: ['./work', './conf']
  databaseType: 'YAML config + query log in ./work'
  gotcha:
    title: 'Port 53 is already taken on Ubuntu / Debian'
    body: 'systemd-resolved binds 53 on the host, so the container fails with "address already in use". Free the port first, or the stack never starts.'
    cmd: 'sudo systemctl disable --now systemd-resolved'
---

### Before you start

- **Port 53 is the constraint, not the app.** On Ubuntu/Debian `systemd-resolved` owns it; on
  some NAS images dnsmasq does too. Free the port before the first `up`.
- The wizard listens on **3000**, the admin UI afterwards on **80** by default. Map 80 as well if
  you want to reach the dashboard at the bare domain.

### Why not behind a proxy

DNS over 53 cannot go through Traefik or Caddy — clients speak plain DNS. Keep 53 published, put
only the web UI behind the proxy, and tell your router to hand out this host as DNS.

### Backups

`./conf` is the whole configuration (`AdGuardHome.yaml`, filters, clients); `./work` holds the
query log and statistics, which you can safely discard. Copy `./conf` and you can rebuild the box.
