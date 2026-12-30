import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { publishedEntries } from '../../lib/publication.js';

// Use the same published Astro collection and slugs as /work/[slug].
export const GET: APIRoute = async () => {
  const projects = publishedEntries(await getCollection('projects'));
  const entries = projects.map(({ id, body, data }) => [
    id, ['# ' + data.title, data.summary, body?.trim()].filter(Boolean).join('\n\n'),
  ]);
  return Response.json(Object.fromEntries(entries));
};
