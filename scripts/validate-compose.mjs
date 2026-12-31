#!/usr/bin/env node
/**
 * Validates every template in src/content/apps/ the way a user would use it:
 * write the Compose file + .env to a temp dir, then run `docker compose config -q`.
 *
 * Checks performed per app:
 *   1. Frontmatter parses and every `${VAR}` in the compose file is defined in `.env`.
 *   2. `docker compose config` accepts the CLI variant (relative paths + .env).
 *   3. The Portainer variant (absolute bind mounts, inlined env) also parses.
 *
 * Usage: node scripts/validate-compose.mjs [slug]
 * Requires a Docker CLI on PATH (`docker compose config` never starts containers).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { mergeStack } from '../src/lib/merge.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const appsDir = join(root, 'src', 'content', 'apps');
const only = process.argv[2];

/** Fill `{{NAME}}` placeholders with a deterministic dummy value. */
function renderEnv(env, secrets) {
  return env.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_m, key) =>
    secrets.includes(key) ? 'DummySecretValue0123456789ab' : 'dummy',
  );
}

function portainerize(compose, envMap, slug) {
  const inlined = compose.replace(/\$\{([A-Z0-9_]+)\}/g, (whole, key) =>
    key in envMap ? envMap[key] : whole,
  );
  return inlined
    .split('\n')
    .map((line) => line.replace(/^(\s*-\s*)\.\/([^:\s]+)(:.*)$/, `$1/opt/stacks/${slug}/$2$3`))
    .join('\n');
}

function parseEnv(env) {
  const map = {};
  for (const line of env.split('\n')) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) map[match[1]] = match[2];
  }
  return map;
}

const NETWORK = { traefik: 'proxy', caddy: 'caddy', npm: 'npm_default' };

/**
 * Mirror of the widget's proxy transform: drop the published port from the
 * primary service, attach it to the proxy network and (for Traefik) inject the
 * router labels. Any regression here produces YAML a user cannot paste.
 */
export function applyProxy(compose, kind, proxy) {
  if (!proxy) return compose;
  const lines = compose.split('\n');
  const start = lines.indexOf(`  ${proxy.service}:`);
  if (start === -1) return compose;

  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^ {2}[A-Za-z0-9._-]+:\s*$/.test(lines[i]) || /^[A-Za-z]/.test(lines[i])) {
      end = i;
      break;
    }
  }

  const block = lines.slice(start + 1, end);
  const kept = [];
  let removed = false;
  let inPorts = false;
  let portHeader = '';
  let portItems = [];

  // Keep UDP plus any port that is not the proxied one (DNS 53, SSH 22), and
  // re-emit the `ports:` key those mappings belong to.
  const keepsPort = (item) => {
    if (item.includes('/udp')) return true;
    const spec = item.replace(/^\s*-\s*/, '').replace(/^"|"$/g, '');
    const containerPort = Number(spec.split(':').pop()?.replace(/\/(tcp|udp)$/, ''));
    return Number.isFinite(containerPort) && containerPort !== (proxy?.port ?? -1);
  };

  const flushPorts = () => {
    if (!inPorts) return;
    const keep = portItems.filter(keepsPort);
    if (keep.length !== portItems.length) removed = true;
    if (keep.length > 0) kept.push(portHeader, ...keep);
    inPorts = false;
    portItems = [];
  };

  for (const line of block) {
    if (/^ {4}ports:\s*$/.test(line)) {
      flushPorts();
      inPorts = true;
      portHeader = line;
      continue;
    }
    if (inPorts) {
      if (/^ {6}- /.test(line)) {
        portItems.push(line);
        continue;
      }
      flushPorts();
    }
    kept.push(line);
  }
  flushPorts();

  const net = NETWORK[kind];
  const extra = [];
  if (removed) extra.push('    # ports removed - reached over the proxy network');
  extra.push('    networks:', `      - ${net}`);

  if (kind === 'traefik') {
    const svc = proxy.service;
    extra.push(
      '    labels:',
      '      - "traefik.enable=true"',
      `      - "traefik.http.routers.${svc}.rule=Host(\`${proxy.host}\`)"`,
      `      - "traefik.http.services.${svc}.loadbalancer.server.port=${proxy.port}"`,
    );
  }

  lines.splice(start + 1, block.length, ...kept, ...extra);
  if (!/^networks:/m.test(compose)) {
    lines.push('', 'networks:', `  ${net}:`, '    external: true');
  }
  return lines.join('\n');
}

function composeConfig(compose, cwd) {
  writeFileSync(join(cwd, 'docker-compose.yml'), compose, 'utf8');
  execFileSync('docker', ['compose', 'config', '-q'], { cwd, stdio: 'pipe' });
}

let failures = 0;
let checked = 0;
/** Apps parsed along the way, reused for the stack-builder checks. */
const catalog = [];

/** [label, directory] — stacks get the exact same checks as single apps. */
const sources = [
  ['app', join(root, 'src', 'content', 'apps')],
  ['stack', join(root, 'src', 'content', 'stacks')],
];

const entries = sources.flatMap(([label, dir]) => {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .filter((name) => !only || name === `${only}.md`)
    .sort()
    .map((file) => ({ label, dir, file }));
});

if (entries.length === 0) {
  console.error(only ? `No template named "${only}".` : 'No templates found.');
  process.exit(1);
}

for (const { label, dir: sourceDir, file } of entries) {
  const slug = file.replace(/\.md$/, '');
  const name = `${label}:${slug}`;
  const raw = readFileSync(join(sourceDir, file), 'utf8');
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(raw);

  if (!match) {
    console.error(`✗ ${name}: no frontmatter block`);
    failures++;
    continue;
  }

  let data;
  try {
    data = parse(match[1]);
  } catch (error) {
    console.error(`✗ ${name}: frontmatter is not valid YAML — ${error.message}`);
    failures++;
    continue;
  }

  const env = renderEnv(data.env ?? '', (data.secrets ?? []).map((s) => s.key));
  const envMap = parseEnv(env);

  const declared = new Set((data.env ?? '').match(/^[A-Z0-9_]+=/gm)?.map((l) => l.slice(0, -1)) ?? []);
  const referenced = new Set([...String(data.compose).matchAll(/\$\{([A-Z0-9_]+)\}/g)].map((m) => m[1]));
  const missing = [...referenced].filter((key) => !declared.has(key));

  const dir = mkdtempSync(join(tmpdir(), `ck-${slug}-`));
  try {
    if (missing.length > 0) {
      console.error(`✗ ${name}: \${${missing.join('}, ${')}} used in compose but missing from .env`);
      failures++;
      continue;
    }

    if (env.trim()) writeFileSync(join(dir, '.env'), env, 'utf8');

    try {
      composeConfig(String(data.compose), dir);
    } catch (error) {
      const detail = error.stderr?.toString().trim() || error.message;
      console.error(`✗ ${name}: CLI compose rejected\n${detail}`);
      failures++;
      continue;
    }

    try {
      composeConfig(portainerize(String(data.compose), envMap, slug), dir);
    } catch (error) {
      const detail = error.stderr?.toString().trim() || error.message;
      console.error(`✗ ${name}: Portainer variant rejected\n${detail}`);
      failures++;
      continue;
    }

    for (const kind of ['traefik', 'caddy', 'npm']) {
      try {
        composeConfig(applyProxy(String(data.compose), kind, data.proxy), dir);
      } catch (error) {
        const detail = error.stderr?.toString().trim() || error.message;
        console.error(`✗ ${name}: ${kind} proxy variant rejected\n${detail}`);
        failures++;
        break;
      }
    }

    catalog.push({
      slug,
      title: data.title ?? slug,
      ramMb: data.ramMb ?? 0,
      compose: String(data.compose),
      env: String(data.env ?? ''),
      secrets: data.secrets ?? [],
      hosts: data.proxy ? [{ service: data.proxy.service, port: data.proxy.port, host: data.proxy.host }] : [],
    });

    checked++;
    console.log(`✓ ${name}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/* ------------------------------------------------------------------ *
 * Stack builder: a merged combination must still parse, and known
 * service-name collisions must be reported rather than silently merged.
 * ------------------------------------------------------------------ */
const combos = [
  { label: 'stack:vaultwarden+linkding+uptime-kuma', slugs: ['vaultwarden', 'linkding', 'uptime-kuma'], expectConflict: false },
  { label: 'stack:paperless-ngx+stirling-pdf', slugs: ['paperless-ngx', 'stirling-pdf'], expectConflict: false },
  { label: 'stack:immich+paperless-ngx', slugs: ['immich', 'paperless-ngx'], expectConflict: true },
];

for (const combo of only ? [] : combos) {
  const picked = combo.slugs.map((slug) => catalog.find((app) => app.slug === slug)).filter(Boolean);
  if (picked.length !== combo.slugs.length) {
    console.error(`✗ ${combo.label}: missing template(s) ${combo.slugs.filter((s) => !picked.some((p) => p.slug === s)).join(', ')}`);
    failures++;
    continue;
  }

  const secretValues = {};
  for (const app of picked) {
    secretValues[app.slug] = {};
    for (const secret of app.secrets) secretValues[app.slug][secret.key] = 'DummySecretValue0123456789ab';
  }

  const result = mergeStack(picked, secretValues);
  const hasConflict = result.conflicts.length > 0;

  if (combo.expectConflict) {
    if (!hasConflict) {
      console.error(`✗ ${combo.label}: expected a service-name conflict, got a clean merge`);
      failures++;
    } else {
      console.log(`✓ ${combo.label} (blocked: ${result.conflicts.map((c) => c.service).join(', ')})`);
    }
    continue;
  }

  if (hasConflict) {
    console.error(`✗ ${combo.label}: unexpected conflict on ${result.conflicts.map((c) => c.service).join(', ')}`);
    failures++;
    continue;
  }

  const dir = mkdtempSync(join(tmpdir(), 'ck-stack-'));
  try {
    writeFileSync(join(dir, 'docker-compose.yml'), result.compose, 'utf8');
    writeFileSync(join(dir, '.env'), result.env, 'utf8');
    execFileSync('docker', ['compose', 'config', '-q'], { cwd: dir, stdio: 'pipe' });
    console.log(`✓ ${combo.label}`);
  } catch (error) {
    const detail = error.stderr?.toString().trim() || error.message;
    console.error(`✗ ${combo.label}: merged compose rejected\n${detail}`);
    failures++;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

console.log(`\n${checked}/${entries.length} templates valid.`);
process.exit(failures === 0 ? 0 : 1);
