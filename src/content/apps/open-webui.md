---
title: Open WebUI
tagline: 'ChatGPT-style interface for local or remote models. Talks to Ollama out of the box, plus any OpenAI-compatible API, with users, chats and RAG document uploads.'
category: 'AI'
replaces: ['ChatGPT Plus', 'Claude Pro', 'LM Studio (GUI)']
featured: false
ram: '~500 MB'
ramMb: 512
arch: ['amd64', 'arm64']
disk: '~1.5 GB'
image: 'ghcr.io/open-webui/open-webui:main'
defaultPort: 3000
website: 'https://openwebui.com'
github: 'https://github.com/open-webui/open-webui'
docs: 'https://docs.openwebui.com'
verified: '2026-12-31'
version: 'main'
secrets:
  - key: WEBUI_SECRET_KEY
    kind: hex
    bytes: 32
    label: Session signing key
compose: |
  services:
    open-webui:
      image: ghcr.io/open-webui/open-webui:main
      container_name: open-webui
      restart: unless-stopped
      environment:
        OLLAMA_BASE_URL: "${OLLAMA_BASE_URL}"
        WEBUI_SECRET_KEY: "${WEBUI_SECRET_KEY}"
        TZ: "${TZ}"
      extra_hosts:
        - "host.docker.internal:host-gateway"
      volumes:
        - ./data:/app/backend/data
      ports:
        - "3000:8080"
env: |
  OLLAMA_BASE_URL=http://host.docker.internal:11434
  TZ=Etc/UTC
  WEBUI_SECRET_KEY={{WEBUI_SECRET_KEY}}
proxy:
  service: open-webui
  port: 8080
  host: ai.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 3000 and register — the first account becomes admin. If the model list is empty, the backend is not reachable: check OLLAMA_BASE_URL and that Ollama answers on its port.'
  backupPaths:
    - './data'
  databaseType: 'SQLite database, chats and vector embeddings in ./data'
  gotcha:
    title: 'The UI is only a front end'
    body: 'Open WebUI needs a model backend. With no Ollama reachable at OLLAMA_BASE_URL the UI loads fine and answers nothing, which reads as a broken container.'
---

### Before you start

- Open WebUI is only the front end — it needs a model backend. Either point `OLLAMA_BASE_URL` at an
  Ollama instance (the default uses `host.docker.internal`, which resolves to your host from inside
  Docker on Linux via `extra_hosts`) or at an OpenAI-compatible endpoint.
- `WEBUI_SECRET_KEY` signs session cookies. Generate once and keep it; changing it logs every user out.
- First account created becomes the admin. Create it immediately on an internet-facing instance.

### First run

1. `docker compose up -d`, open `http://<host>:3000` and register.
2. If the model list is empty, the backend is not reachable: `docker compose logs open-webui` shows the
   connection error, and `curl http://<host>:11434/api/tags` proves whether Ollama answers at all.
3. Upload a PDF into a chat to test RAG — it needs an embedding model, which Ollama pulls on demand.

### Resource notes

The UI idles around 400–500 MB; document ingestion (chunking + embeddings) is the spike. The models
themselves run in Ollama, not here, so size the *other* container for the weights.
