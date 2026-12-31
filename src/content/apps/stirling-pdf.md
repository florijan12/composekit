---
title: Stirling PDF
tagline: 'Local PDF toolbox: merge, split, OCR, compress, sign, redact and convert — 50+ tools with no upload to a third party.'
category: 'Documents'
replaces: ['Adobe Acrobat', 'Smallpdf', 'iLovePDF']
ram: '~512 MB'
ramMb: 512
arch: ['amd64', 'arm64']
disk: '~1.2 GB'
image: 'stirlingtools/stirling-pdf:latest'
defaultPort: 8080
website: 'https://stirlingpdf.io'
github: 'https://github.com/Stirling-Tools/Stirling-PDF'
docs: 'https://docs.stirlingpdf.com'
verified: '2026-12-31'
version: 'latest'
secrets:
  - key: ADMIN_PASSWORD
    kind: password
    bytes: 24
    label: Login password (only used when security is on)
compose: |
  services:
    stirling-pdf:
      image: stirlingtools/stirling-pdf:latest
      container_name: stirling-pdf
      restart: unless-stopped
      environment:
        TZ: "${TZ}"
        DOCKER_ENABLE_SECURITY: "false"
        INSTALL_BOOK_AND_ADVANCED_HTML_OPS: "false"
        LANGS: en_GB
      volumes:
        - ./tessdata:/usr/share/tessdata
        - ./configs:/configs
        - ./logs:/logs
        - ./pipeline:/pipeline
      ports:
        - "8080:8080"
env: |
  TZ=Etc/UTC
proxy:
  service: stirling-pdf
  port: 8080
  host: pdf.example.com
  websocket: false
runbook:
  firstBoot: 'Open port 8080 — every tool (merge, split, OCR, compress, sign) works immediately with no account. Upload a PDF and run Compress to confirm the container can write to ./logs.'
  backupPaths:
    - './configs'
    - './tessdata'
  databaseType: 'Stateless file processor; only custom configs and OCR language data are kept'
  gotcha:
    title: 'Login is disabled by default'
    body: 'DOCKER_ENABLE_SECURITY is "false" in this template, so anyone who can reach the port can use every tool. Set it to "true" and add SECURITY_INITIALLOGIN_USERNAME/PASSWORD before exposing it.'
---

### Before you start

- Security is **off** by default: anyone who can reach the port can use every tool. Set
  `DOCKER_ENABLE_SECURITY: "true"` and add `SECURITY_INITIALLOGIN_USERNAME` /
  `SECURITY_INITIALLOGIN_PASSWORD` before the first start if the box is internet-facing.
- `INSTALL_BOOK_AND_ADVANCED_HTML_OPS: "true"` pulls a Calibre layer and roughly doubles the image
  size. Only enable it if you need EPUB/PDF book conversion.

### First run

1. `docker compose up -d`, open `http://<host>:8080`.
2. Upload a PDF and run **Compress** — that is the tool that pays for itself on scanned documents.
3. For OCR to work on non-English scans, set `LANGS` to your language and restart. Tesseract data
   is downloaded into `./tessdata` on first start.

### Limits worth knowing

The default JVM heap is sized for a small VPS. Merging a 900-page document can exhaust it; raise
the container memory limit to 2 GB or `JAVA_TOOL_OPTIONS: "-Xmx2g"` if you routinely work with big
files. The web UI is stateless — nothing you upload is persisted server-side, only the config and
logs in the mounted folders.
