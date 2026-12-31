/**
 * GitHub Pages project sites live under `/<repo>/`, so every root-absolute
 * link has to be prefixed with Astro's `base`. Import `url()` instead of
 * writing `href="/apps/"` anywhere in a component.
 */
const rawBase = import.meta.env.BASE_URL ?? '/';
const base = rawBase === '/' ? '' : rawBase.replace(/\/+$/, '');

/** Prefix a site-root path with the configured `base`. */
export function url(path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}

/** Absolute URL for canonical / Open Graph tags. */
export function absoluteUrl(path: string, site: URL | undefined): string {
  return new URL(url(path), site ?? 'http://localhost:4321').href;
}
