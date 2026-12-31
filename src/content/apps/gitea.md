---
title: Gitea
tagline: 'Lightweight self-hosted Git server: repos, issues, pull requests, actions and packages. One Go binary, no Java, no Kubernetes — and it runs on a Pi 3.'
category: 'Developer tools'
replaces: ['GitHub (private repos)', 'GitLab CE', 'Bitbucket']
featured: true
ram: '~200 MB'
ramMb: 320
arch: ['amd64', 'arm64', 'armv7']
disk: '~1 GB + repositories'
image: 'gitea/gitea:latest'
defaultPort: 3000
website: 'https://gitea.com'
github: 'https://github.com/go-gitea/gitea'
docs: 'https://docs.gitea.com/installation/install-with-docker'
verified: '2026-12-31'
version: 'latest'
compose: |
  services:
    gitea:
      image: gitea/gitea:latest
      container_name: gitea
      restart: unless-stopped
      environment:
        USER_UID: "1000"
        USER_GID: "1000"
        TZ: "${TZ}"
        GITEA__database__DB_TYPE: sqlite3
        GITEA__server__SSH_PORT: "2222"
      volumes:
        - ./data:/data
        - /etc/timezone:/etc/timezone:ro
        - /etc/localtime:/etc/localtime:ro
      ports:
        - "3000:3000"
        - "2222:22"
env: |
  TZ=Etc/UTC
proxy:
  service: gitea
  port: 3000
  host: git.example.com
  websocket: true
runbook:
  firstBoot: 'Open port 3000, check the Domain and Application URL fields on the installer screen (they decide every clone URL), then click Install Gitea.'
  backupPaths: ['./data']
  databaseType: 'SQLite database plus bare Git repositories in ./data'
  gotcha:
    title: 'SSH clone uses port 2222, not 22'
    body: 'Your host SSH daemon already owns port 22, so Gitea publishes SSH on 2222 and advertises ssh://git@git.example.com:2222/you/repo.git. Selecting a proxy above leaves 2222 published on purpose: an HTTP proxy cannot carry SSH.'
---

### Before you start

- The **installer screen is one-shot**: domain, SSH port and database type are written into
  `app.ini` on submit. Set `GITEA__server__DOMAIN` and `ROOT_URL` correctly the first time — fixing
  them later means editing `./data/gitea/conf/app.ini`.
- `USER_UID`/`USER_GID` must match the owner of `./data`, otherwise repository hooks fail with
  permission errors during the first push.
- SSH lives on **2222** because 22 is the host's. Clients clone over
  `ssh://git@your-host:2222/user/repo.git`; there is no way around that without moving your own
  SSH daemon.

### Ports and the proxy

If you select Traefik/Caddy/NPM in the card above, the web port (3000) stops being published and
**2222 stays**, because an HTTP proxy has no way to carry SSH. That is deliberate: losing 2222
would break `git push` for everyone.

### Backups

`./data` is everything: `git/repositories/` (bare repos), `gitea/conf/app.ini`, SQLite and the
avatars. Stop the container before copying, or use the built-in `gitea dump` command, which
produces a single restorable archive.
