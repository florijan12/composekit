/**
 * Stack Builder merge engine.
 *
 * Shared by the browser (StackCart.astro) and the Node validation script, so the
 * YAML a visitor downloads is byte-identical to the YAML CI checks with
 * `docker compose config`.
 *
 * Rules, in order of importance:
 *  - A service name may only appear once across the whole merged stack. Two apps
 *    that both define `database` cannot be merged safely (their env values point
 *    at the bare name), so that is reported as a conflict instead of guessing.
 *  - `ports:` are dropped for every service. Two apps routinely publish 8080, and
 *    a multi-app box is meant to sit behind one reverse proxy anyway.
 *  - Env keys that appear in more than one app are namespaced per app
 *    (`DB_PASSWORD` → `PAPERLESS_DB_PASSWORD`) and the `${VAR}` references inside
 *    that app's compose are rewritten to match. Token-level rewriting only.
 *  - `{{SECRET}}` placeholders are resolved from the values generated in the
 *    browser; CI resolves them with a dummy value.
 */

/**
 * @typedef {object} AppTemplate
 * @property {string} slug
 * @property {string} title
 * @property {number} ramMb
 * @property {string} compose
 * @property {string} [env]
 * @property {{service: string, port: number, host: string}[]} [hosts]
 */

const SERVICE_START = /^ {2}([A-Za-z0-9._-]+):\s*$/;

/**
 * Split a compose file into its services plus anything outside `services:`.
 * @param {string} text
 * @returns {{services: {name: string, lines: string[]}[], suffix: string[]}}
 */
export function splitCompose(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const startIndex = lines.findIndex((line) => line.trim() === 'services:');
  if (startIndex === -1) return { services: [], suffix: [] };

  /** @type {{name: string, lines: string[]}[]} */
  const services = [];
  let current = null;
  let suffix = [];

  for (let i = startIndex + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^[A-Za-z]/.test(line)) {
      suffix = lines.slice(i);
      break;
    }
    const match = SERVICE_START.exec(line);
    if (match) {
      current = { name: match[1], lines: [] };
      services.push(current);
      continue;
    }
    if (current) current.lines.push(line);
  }

  for (const service of services) {
    while (service.lines.length && service.lines[service.lines.length - 1].trim() === '') {
      service.lines.pop();
    }
  }

  return { services, suffix };
}

/** Remove the published-port block so two apps cannot fight over 8080. */
function stripPorts(lines) {
  const kept = [];
  let skipping = false;
  let removed = false;
  for (const line of lines) {
    if (/^ {4}ports:\s*$/.test(line)) {
      skipping = true;
      removed = true;
      continue;
    }
    if (skipping) {
      if (/^ {6}- /.test(line)) continue;
      if (line.trim() === '') continue;
      skipping = false;
    }
    kept.push(line);
  }
  return { lines: kept, removed };
}

/** @param {string} text */
export function parseEnv(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const index = line.indexOf('=');
      return index === -1 ? [line, ''] : [line.slice(0, index), line.slice(index + 1)];
    });
}

/** `paperless-ngx` → `PAPERLESS_NGX` */
function envPrefix(slug) {
  return slug.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

/**
 * Wrap a compose file + .env into a single POSIX script the visitor can read
 * before running it. Single-quoted heredocs mean nothing inside the YAML — a
 * generated `$` password included — is expanded by the shell.
 *
 * @param {{dir: string, compose: string, env?: string, prereq?: string}} input
 * @returns {string}
 */
export function buildBootstrapScript({ dir, compose, env = '', prereq = '' }) {
  const lines = [
    `# One paste into a terminal on the server. Creates ./${dir} and boots it.`,
    '# Needs only docker with the compose plugin — no curl, no jq, no Python.',
  ];
  if (prereq) lines.push(`# Run first if you have not already: ${prereq}`);
  lines.push('', 'set -e', `mkdir -p ${dir} && cd ${dir}`, '');

  if (env.trim()) {
    lines.push("cat << 'EOF' > .env", env.trimEnd(), 'EOF', '');
  }

  lines.push(
    "cat << 'EOF' > docker-compose.yml",
    compose.trimEnd(),
    'EOF',
    '',
    'chmod 600 .env 2>/dev/null || true',
    'docker compose up -d',
    'docker compose ps',
  );

  return lines.join('\n');
}

/**
 * @param {AppTemplate[]} apps
 * @param {Record<string, Record<string, string>>} [secretValues] Values keyed by
 *   app slug, then secret name. Missing entries resolve to an empty string.
 */
export function mergeStack(apps, secretValues = {}) {
  /** @type {{service: string, owners: string[]}[]} */
  const conflicts = [];
  /** @type {Map<string, string>} */
  const serviceOwner = new Map();
  /** @type {Map<string, number>} */
  const keyCount = new Map();

  const parsed = apps.map((app) => {
    const { services } = splitCompose(app.compose || '');
    const envPairs = parseEnv(app.env || '');
    for (const service of services) {
      const owner = serviceOwner.get(service.name);
      if (owner) {
        const existing = conflicts.find((conflict) => conflict.service === service.name);
        if (existing) existing.owners.push(app.title);
        else conflicts.push({ service: service.name, owners: [owner, app.title] });
      } else {
        serviceOwner.set(service.name, app.title);
      }
    }
    for (const [key] of envPairs) keyCount.set(key, (keyCount.get(key) ?? 0) + 1);
    return { app, services, envPairs };
  });

  const composeLines = ['services:'];
  const envLines = ['# Generated by the ComposeKit stack builder'];
  const hosts = [];

  for (const { app, services, envPairs } of parsed) {
    const prefix = envPrefix(app.slug);

    /** @type {Record<string, string>} original env key → final env key */
    const renamed = {};
    for (const [key] of envPairs) {
      renamed[key] = (keyCount.get(key) ?? 0) > 1 ? `${prefix}_${key}` : key;
    }

    const host = app.hosts?.[0]?.host;
    if (host) hosts.push({ title: app.title, host });
    composeLines.push('', `  # --- ${app.title}${host ? ` — ${host}` : ''} ---`);

    for (const service of services) {
      const { lines } = stripPorts(service.lines);
      composeLines.push(`  ${service.name}:`, ...lines);
    }

    for (const [key, value] of envPairs) {
      const resolved = value.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_match, name) =>
        secretValues[app.slug]?.[name] ?? '',
      );
      envLines.push(`${renamed[key]}=${resolved}`);
    }
  }

  // Rewrite `${VAR}` inside each app's block to its namespaced key. Done on the
  // assembled text per app so two apps never rewrite each other.
  let compose = composeLines.join('\n');
  for (const { app, envPairs } of parsed) {
    const prefix = envPrefix(app.slug);
    const block = new RegExp(`(  # --- ${app.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\n]*\\n)([\\s\\S]*?)(?=\\n  # --- |$)`);
    compose = compose.replace(block, (whole, header, body) => {
      let next = body;
      for (const [key] of envPairs) {
        if ((keyCount.get(key) ?? 0) > 1) {
          next = next.replaceAll(`\${${key}}`, `\${${prefix}_${key}}`);
        }
      }
      return header + next;
    });
  }

  const header = [
    `# ComposeKit stack builder`,
    `# ${apps.length} templates · ~${apps.reduce((sum, app) => sum + (app.ramMb || 0), 0)} MB combined`,
    `#`,
    `# Ports are not published: run one reverse proxy in front of this stack and`,
    `# point it at the container names below, then "docker compose up -d".`,
    ...hosts.map((entry) => `#   ${entry.host.padEnd(28)} → ${entry.title}`),
    `#`,
    `# Merged automatically from individually verified templates. The combination`,
    `# itself is not independently tested — check the logs on first boot.`,
  ].join('\n');

  return {
    ok: conflicts.length === 0,
    conflicts,
    compose: `${header}\n\n${compose.trimEnd()}\n`,
    env: `${envLines.join('\n')}\n`,
    totalRamMb: apps.reduce((sum, app) => sum + (app.ramMb || 0), 0),
    hosts,
  };
}
