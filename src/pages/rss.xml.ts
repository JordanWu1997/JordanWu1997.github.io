import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../data/site';
import { publishedEntries } from '../lib/publication.js';

export async function GET(context: APIContext) {
  const notes = publishedEntries(await getCollection('notes'))
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

  return rss({
    title: `${SITE.name} — Notes`,
    description: 'Engineering notes, movie reviews, book reflections, and diaries.',
    site: context.site || SITE.url,
    items: notes.map((note) => ({
      title: note.data.title,
      pubDate: note.data.date,
      description: note.data.summary,
      link: `/notes/${note.id}/`,
      categories: [note.data.type, ...note.data.tags],
    })),
  });
}
