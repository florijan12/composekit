---
title: n8n
tagline: 'Source-available workflow automation with 400+ integrations and real code nodes. The self-hosted Zapier that does not bill per task.'
category: 'Automation'
replaces: ['Zapier', 'Make', 'IFTTT']
ram: '~400 MB'
ramMb: 512
arch: ['amd64', 'arm64']
disk: '~600 MB'
image: 'docker.n8n.io/n8nio/n8n:latest'
defaultPort: 5678
website: 'https://n8n.io'
github: 'https://github.com/n8n-io/n8n'
docs: 'https://docs.n8n.io/hosting/installation/docker/'
verified: '2026-12-31'
version: 'latest'
secrets:
  - key: ENCRYPTION_KEY
    kind: hex
    bytes: 32
    label: Credential encryption key — back this up
compose: |
  services:
    n8n:
      image: docker.n8n.io/n8nio/n8n:latest
      container_name: n8n
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        N8N_HOST: "${N8N_HOST}"
        N8N_PORT: 5678
        N8N_PROTOCOL: https
        WEBHOOK_URL: "${APP_URL}"
        N8N_ENCRYPTION_KEY: "${ENCRYPTION_KEY}"
        GENERIC_TIMEZONE: "${TZ}"
      volumes:
        - ./data:/home/node/.n8n
      ports:
        - "5678:5678"
env: |
  APP_URL=https://n8n.example.com
  N8N_HOST=n8n.example.com
  TZ=Etc/UTC
  ENCRYPTION_KEY={{ENCRYPTION_KEY}}
proxy:
  service: n8n
  port: 5678
  host: n8n.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 5678 and create the owner account — the first account registered becomes the instance owner. Then build a throwaway Webhook -> Respond node to prove the public URL works.'
  backupPaths:
    - './data'
  databaseType: 'SQLite database plus the credential encryption key in ./data'
  gotcha:
    title: 'Lose N8N_ENCRYPTION_KEY and every stored credential dies'
    body: 'The key in .env encrypts all saved API keys and OAuth tokens. Back it up outside the server; without it the workflows still exist but every credential is unreadable.'
---

### Before you start

- **`N8N_ENCRYPTION_KEY` is not optional.** It encrypts every stored credential. Lose it and your
  workflows still exist but every API key, OAuth token and database password inside them becomes
  unreadable. Back it up somewhere outside this server.
- `WEBHOOK_URL` must match the public URL, or webhook triggers hand out `localhost` URLs to Stripe,
  GitHub and the rest.

### First run

1. `docker compose up -d`, open `https://n8n.example.com` and create the owner account. The first
   account created becomes the instance owner.
2. Build a throwaway workflow with a **Webhook → Set → Respond to Webhook** chain and hit it from
   `curl` — that proves proxy, TLS and webhook routing in one shot.
3. On a single-user instance, disable signups afterwards via `N8N_USER_MANAGEMENT_DISABLED=false`
   plus owner-only access, or keep the instance behind your proxy's auth.

### Backups

`./data` holds `database.sqlite`, the encryption key and all workflow JSON. Two files matter more
than the rest: `.n8n/config` and `database.sqlite`. Copy the whole folder while stopped.

### Resource notes

The base container idles around 200 MB and spikes during large Code-node runs. `n8n` is Node — a
single workflow processing a 100k-row sheet can eat 1 GB on its own, so cap the container rather
than the VM if you share the box.
