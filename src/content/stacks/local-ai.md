---
title: Local AI
tagline: 'Ollama for the models, Open WebUI for the chat interface. A private ChatGPT replacement that keeps every prompt on your own hardware.'
apps: ['open-webui', 'ollama']
useCase: 'Local AI'
ram: '~8 GB'
ramMb: 8192
arch: ['amd64', 'arm64']
disk: '~6 GB + models'
verified: '2026-12-31'
secrets:
  - key: WEBUI_SECRET_KEY
    kind: hex
    bytes: 32
    label: Session signing key
compose: |
  services:
    ollama:
      image: ollama/ollama:latest
      container_name: ollama
      restart: unless-stopped
      environment:
        OLLAMA_KEEP_ALIVE: "30m"
      volumes:
        - ./ollama:/root/.ollama
      ports:
        - "11434:11434"

    open-webui:
      image: ghcr.io/open-webui/open-webui:main
      container_name: open-webui
      restart: unless-stopped
      depends_on:
        - ollama
      environment:
        OLLAMA_BASE_URL: "http://ollama:11434"
        WEBUI_SECRET_KEY: "${WEBUI_SECRET_KEY}"
        ENABLE_OPENAI_API: "false"
        TZ: "${TZ}"
      volumes:
        - ./open-webui:/app/backend/data
      ports:
        - "3000:8080"
env: |
  TZ=Etc/UTC
  WEBUI_SECRET_KEY={{WEBUI_SECRET_KEY}}
proxy:
  service: open-webui
  port: 8080
  host: ai.example.com
  websocket: true
---

### Sizing before you pull

The containers are small; the **models are not**. A 7–8B model in 4-bit quantization needs roughly
5–6 GB of free RAM to run at a usable speed, and a 32B model needs about four times that. Disk is the
other surprise: each model lives under `./ollama` at 2–20 GB.

If you have a GPU, add it to the Ollama service or the model runs on CPU at a few tokens per second:

```yaml
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
```

### First run

1. `docker compose up -d`, then pull a model — this is the step people miss, because Open WebUI
   looks ready before any model exists:
   `docker compose exec ollama ollama pull llama3.2:3b`
2. Open `https://ai.example.com`, register the first account (it becomes the admin).
3. In **Admin settings → Models** confirm Ollama is detected at `http://ollama:11434`. If it is not,
   the two containers are not on the same network.

### Notes

- `OLLAMA_KEEP_ALIVE=30m` keeps the model in memory between prompts. Drop it to a lower value on a
  box you share with other services — a loaded model holds gigabytes until it expires.
- Open WebUI stores chats, users and uploaded documents in `./open-webui`. Back that up; `./ollama`
  is re-downloadable, so it is the one folder you can skip.
- Downloading models is unauthenticated on port 11434. Publish that port only on localhost
  (`127.0.0.1:11434:11434`) if the host is internet-facing.
