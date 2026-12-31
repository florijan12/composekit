import type { CollectionEntry } from 'astro:content';

export type SegmentGroup = 'ram' | 'hardware';

export interface Segment {
  /** URL segment: /ram/<slug> or /hardware/<slug> */
  slug: string;
  /** Short label for chips */
  label: string;
  /** <title> and <h1> */
  title: string;
  description: string;
  /** Two or three paragraphs of real copy — this is what makes the page rank. */
  intro: string[];
  group: SegmentGroup;
  maxRam?: number;
  minRam?: number;
  arch?: string;
}

export const ramSegments: Segment[] = [
  {
    slug: 'under-256mb',
    label: '≤ 256 MB',
    title: 'Self-hosted apps under 256 MB of RAM',
    description:
      'Docker Compose templates that idle under 256 MB of RAM — password managers, bookmark sync, status pages and other services you can run on a Raspberry Pi or a €4 VPS.',
    intro: [
      'These templates stay under 256 MB of resident memory once the stack has settled, measured with `docker stats` after the container finished its first-run migrations rather than taken from a marketing page.',
      'That budget is what makes a 1 GB VPS or a Raspberry Pi Zero 2 W viable: three or four of these fit next to each other with room for the OS and a reverse proxy.',
    ],
    group: 'ram',
    maxRam: 256,
  },
  {
    slug: 'under-512mb',
    label: '≤ 512 MB',
    title: 'Self-hosted apps under 512 MB of RAM',
    description:
      'Every Docker Compose template here runs comfortably in 512 MB of RAM — enough for automation, bookmarks, simpler document tools and a monitoring stack on a small VPS.',
    intro: [
      'A 512 MB ceiling covers most single-purpose self-hosted services, and it is the honest limit of a 1 GB VPS once you add a reverse proxy, Docker itself and some page cache.',
      'The figures come from `docker stats` on a settled container — Java or Node apps can spike well above their idle footprint during imports, so the per-page notes call out the cases where a one-off job needs more headroom than the idle number suggests.',
    ],
    group: 'ram',
    maxRam: 512,
  },
  {
    slug: 'under-1gb',
    label: '≤ 1 GB',
    title: 'Self-hosted apps under 1 GB of RAM',
    description:
      'Docker Compose templates that fit in 1 GB — document scanners, media servers and workflow automation for a small VPS or an old mini PC.',
    intro: [
      'One gigabyte is where self-hosting stops being a novelty: media servers, OCR pipelines and workflow automation all land in this band.',
      'If your host has exactly 1 GB, treat these as one-per-box templates unless the notes say otherwise — the page for each app states the realistic floor, not the theoretical minimum.',
    ],
    group: 'ram',
    maxRam: 1024,
  },
  {
    slug: 'under-2gb',
    label: '≤ 2 GB',
    title: 'Self-hosted apps under 2 GB of RAM',
    description:
      'Photo libraries, document management and multi-container stacks that need up to 2 GB — the sweet spot for a 4 GB VPS running three or four services.',
    intro: [
      'The 2 GB band is where the genuinely useful heavyweights live: Immich with its machine-learning container, Paperless-ngx with Postgres and Redis, Jellyfin while transcoding.',
      'On a 4 GB machine you can run two or three of these at once, which is why the RAM figure on every card is paired with the container count in the notes.',
    ],
    group: 'ram',
    maxRam: 2048,
  },
];

export const hardwareSegments: Segment[] = [
  {
    slug: 'arm64',
    label: 'ARM64',
    title: 'Docker Compose templates that run on ARM64',
    description:
      'Self-hosted apps with published ARM64 images — Raspberry Pi, Apple Silicon, Ampere and ARM VPS hosts. Every template lists the architectures its image actually ships.',
    intro: [
      'Every template here ships a multi-arch image that includes `linux/arm64`, so `docker compose up` on a Pi 4/5, an Apple Silicon Mac or an ARM cloud instance pulls the native build instead of emulating x86.',
      'Every card states the architectures its image publishes, so you can tell a native ARM build from one that would run through emulation — which is what happens when an image ships amd64 only, at roughly a quarter of the speed.',
    ],
    group: 'hardware',
    arch: 'arm64',
  },
  {
    slug: 'raspberry-pi',
    label: 'Raspberry Pi',
    title: 'Docker Compose apps for a Raspberry Pi',
    description:
      'Self-hosted services that fit a Raspberry Pi: ARM64 images and under 1 GB of RAM, so the board stays responsive with a reverse proxy and a few containers alongside.',
    intro: [
      'A Pi is limited by two things: memory and SD-card write endurance. These templates respect both — ARM64 images, a RAM footprint that leaves the board headroom, and bind mounts pointed at a path you can move to an SSD.',
      'If you are on a Pi, put `./data` volumes on USB-attached SSD storage. Postgres and SQLite both write constantly, and an SD card that dies takes the backup window with it.',
    ],
    group: 'hardware',
    arch: 'arm64',
    maxRam: 1024,
  },
];

export const allSegments: Segment[] = [...ramSegments, ...hardwareSegments];

export function segmentPath(segment: Segment): string {
  return `/${segment.group}/${segment.slug}/`;
}

/** Filter a collection against a segment's constraints. */
export function appsForSegment(
  apps: CollectionEntry<'apps'>[],
  segment: Segment,
): CollectionEntry<'apps'>[] {
  return apps
    .filter((app) => {
      if (segment.maxRam !== undefined && app.data.ramMb > segment.maxRam) return false;
      if (segment.minRam !== undefined && app.data.ramMb < segment.minRam) return false;
      if (segment.arch && !app.data.arch.includes(segment.arch)) return false;
      return true;
    })
    .sort((a, b) => a.data.ramMb - b.data.ramMb || a.data.title.localeCompare(b.data.title));
}

export function segmentsFor(group: SegmentGroup): Segment[] {
  return group === 'ram' ? ramSegments : hardwareSegments;
}
