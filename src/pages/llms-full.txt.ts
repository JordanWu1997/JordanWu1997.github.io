import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { profileMarkdown } from '../data/profile';
import { SITE } from '../data/site';
import { publishedEntries } from '../lib/publication.js';

export const GET: APIRoute = async () => {
  const projects = publishedEntries(await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const notes = publishedEntries(await getCollection('notes'))
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
  const sheets = await getCollection('sheets');

  const sections: string[] = [
    `# ${SITE.name} (${SITE.shortName}) — Complete Site Context`,
    '',
    `Location: ${SITE.location}`,
    `Email: ${SITE.email}`,
    `GitHub: ${SITE.github}`,
    `LinkedIn: ${SITE.linkedin}`,
    `Status: ${SITE.openToWork ? SITE.openToWorkLabel : 'Not actively searching'}`,
    '',
    '## Professional Summary',
    SITE.heroIntro,
    '',
    profileMarkdown(),
    '',
    '## Website design and safety (/engineering/)',
    'Astro builds static pages and Pagefind supplies site search. A Python service streams public answers from a local LLM over Tailscale.',
    'Ask uses published content. Studio is for the authenticated owner. The Co-Work agent presents a diff for approval before saving site copy, slideshow and Markdown edits. Deletion also requires approval. The owner publishes saved site changes separately.',
    '',
    '## Projects & Case Studies',
  ];

  for (const p of projects) {
    sections.push(
      '',
      `### ${p.data.title} (/work/${p.id}/)`,
      `Category: ${p.data.category} | Period: ${p.data.period} | Tags: ${p.data.tags.join(', ')}`,
      p.data.repoUrl ? `Repo: ${p.data.repoUrl}` : '',
      p.data.summary,
      '',
      (p.body || '').trim()
    );
  }

  sections.push('', '## Notes (Engineering, Movies, Books, Diaries)');
  for (const n of notes) {
    sections.push(
      '',
      `### ${n.data.title} (/notes/${n.id}/)`,
      `Type: ${n.data.type} | Date: ${n.data.date.toISOString().slice(0, 10)} | Lang: ${n.data.lang}${n.data.rating ? ` | Rating: ${n.data.rating}/5` : ''}${n.data.creator ? ` | Creator: ${n.data.creator}` : ''}`,
      n.data.summary,
      '',
      (n.body || '').trim()
    );
  }

  sections.push('', '## Music Sheet Collection');
  for (const s of sheets) {
    sections.push(
      `- ${s.data.title} by ${s.data.composer} (${s.data.instrument}, ${s.data.difficulty}, ${s.data.pages.length} pages) — /collections/sheets/${s.id}/`
    );
  }

  return new Response(sections.filter((line) => line !== null).join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
