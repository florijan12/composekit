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

function composeConfig(compose, cwd) {
  writeFileSync(join(cwd, 'docker-compose.yml'), compose, 'utf8');
  execFileSync('docker', ['compose', 'config', '-q'], { cwd, stdio: 'pipe' });
}

let failures = 0;
let checked = 0;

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

    checked++;
    console.log(`✓ ${name}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

console.log(`\n${checked}/${entries.length} templates valid.`);
process.exit(failures === 0 ? 0 : 1);
