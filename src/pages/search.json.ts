import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { ramSegments, hardwareSegments, segmentPath } from '../lib/segments';
import { url } from '../lib/paths';

/**
 * Tiny static search index for the ⌘K palette. Built at build time — no server,
 * no search service, ~10 KB for the whole catalog.
 */
export const GET: APIRoute = async () => {
  const [apps, stacks] = await Promise.all([getCollection('apps'), getCollection('stacks')]);

  const appEntries = apps.map((app) => ({
    title: app.data.title,
    subtitle: `${app.data.category} · ${app.data.ram}${
      app.data.replaces.length ? ` · replaces ${app.data.replaces.join(', ')}` : ''
    }`,
    href: url(`/apps/${app.id}/`),
    kind: 'app' as const,
    keywords: [
      app.id,
      app.data.title,
      app.data.category,
      app.data.image,
      ...app.data.replaces,
      ...app.data.arch,
    ]
      .join(' ')
      .toLowerCase(),
  }));

  const stackEntries = stacks.map((stack) => ({
    title: stack.data.title,
    subtitle: `Stack · ${stack.data.apps.length} containers · ${stack.data.ram}`,
    href: url(`/stacks/${stack.id}/`),
    kind: 'stack' as const,
    keywords: [stack.id, stack.data.title, stack.data.useCase, ...stack.data.apps]
      .join(' ')
      .toLowerCase(),
  }));

  const segmentEntries = [...ramSegments, ...hardwareSegments].map((segment) => ({
    title: segment.title,
    subtitle: segment.group === 'ram' ? 'RAM filter' : 'Hardware filter',
    href: url(segmentPath(segment)),
    kind: 'filter' as const,
    keywords: `${segment.slug} ${segment.label} ${segment.title} ${segment.group}`.toLowerCase(),
  }));

  const all = [...appEntries, ...stackEntries, ...segmentEntries];

  return new Response(JSON.stringify(all), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
