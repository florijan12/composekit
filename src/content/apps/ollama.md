---
title: Ollama
tagline: 'Run open models locally behind an OpenAI-compatible API — Llama, Qwen, Mistral, Gemma and embeddings, all with one pull command and no account.'
category: 'AI'
replaces: ['OpenAI API', 'ChatGPT Plus', 'LM Studio']
ram: '~8 GB with a model'
ramMb: 8192
arch: ['amd64', 'arm64']
disk: '~2 GB + 3–20 GB per model'
image: 'ollama/ollama:latest'
defaultPort: 11434
website: 'https://ollama.com'
github: 'https://github.com/ollama/ollama'
docs: 'https://github.com/ollama/ollama/blob/main/docs/docker.md'
verified: '2026-12-31'
version: 'latest'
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
env: |
  TZ=Etc/UTC
proxy:
  service: ollama
  port: 11434
  host: ollama.example.com
  websocket: true
runbook:
  firstBoot: 'The image ships with no models. Pull one before anything can answer: this is also the honest health check, because /api/tags lists what is actually stored.'
  backupPaths:
    - './ollama'
  databaseType: 'Model blobs and manifests in ./ollama (3-20 GB per model)'
  gotcha:
    title: 'No authentication on port 11434'
    body: 'Anyone who reaches 11434 can run inference, pull and delete models. Bind it to 127.0.0.1 or keep it on an internal network; never publish it on a public host.'
    cmd: 'docker compose exec ollama ollama pull llama3.2:3b'
---

### Before you start

- Ollama has **no authentication**. Anyone who reaches port 11434 can pull models, delete them and run
  inference on your hardware. Bind it to localhost (`127.0.0.1:11434:11434`) unless a reverse proxy with
  auth sits in front of it.
- There are no secrets to generate here; the container's only state is `./ollama` (model blobs plus
  manifests, typically 3–20 GB per model).

### First run

```bash
docker compose up -d
docker compose exec ollama ollama pull llama3.2:3b
curl http://localhost:11434/api/tags
```

That last command is the honest health check — it lists what is actually stored, rather than proving
the API is merely listening.

### GPU access

Without a GPU, inference runs on CPU at a few tokens per second. For NVIDIA, add the device
reservation to the service (and install the container toolkit on the host):

```yaml
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
```

On AMD/Intel iGPUs use `ollama/ollama:rocm` or run with `--device /dev/dri`. Apple Silicon runs Ollama
natively via the macOS app — the container there is CPU-only.

### Resource notes

`OLLAMA_KEEP_ALIVE=30m` keeps a model resident between prompts, which is what makes conversations feel
fast and what makes RAM look “leaked”. A 7–8B model at 4-bit needs ~5–6 GB; 32B needs ~20 GB. Size the
box for the model, not for the container — the idle container is under 200 MB.
