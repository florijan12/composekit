import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

/**
 * Everything the stack builder needs to merge templates client-side: the compose
 * body, the .env template, the secret specs and the RAM figure. Built statically
 * so the merge happens in the browser and nothing about the visitor is sent out.
 */
export const GET: APIRoute = async () => {
  const apps = await getCollection('apps');

  const payload = apps.map((app) => ({
    slug: app.id,
    title: app.data.title,
    ramMb: app.data.ramMb,
    ram: app.data.ram,
    compose: app.data.compose,
    env: app.data.env ?? '',
    secrets: app.data.secrets,
    hosts: [
      {
        service: app.data.proxy.service,
        port: app.data.proxy.port,
        host: app.data.proxy.host,
      },
    ],
  }));

  return new Response(JSON.stringify(payload), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
