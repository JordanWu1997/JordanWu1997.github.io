import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../data/site';
import { publishedEntries } from '../lib/publication.js';

export const GET: APIRoute = async () => {
  const projects = publishedEntries(await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const notes = publishedEntries(await getCollection('notes'))
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

  const lines = [
    `# ${SITE.name} (${SITE.shortName})`,
    '',
    `> ${SITE.resumeRole}. ${SITE.heroIntro}`,
    '',
    `- Location: ${SITE.location}`,
    `- Email: ${SITE.email}`,
    `- GitHub: ${SITE.github}`,
    `- LinkedIn: ${SITE.linkedin}`,
    `- Full Context Dump: ${SITE.url}/llms-full.txt`,
    `- Markdown Resume: ${SITE.url}/resume.md`,
    `- Agent Co-Work Manifest: ${SITE.url}/api/agent/manifest.json`,
    '',
    '## Key Pages',
    `- [Home](${SITE.url}/): Overview, flagship AI work, and current snapshot.`,
    `- [Work](${SITE.url}/work/): Applied AI case studies, side projects, and astrophysics research.`,
    `- [Resume](${SITE.url}/resume/): Interactive role-filtered CV and print view.`,
    `- [Notes](${SITE.url}/notes/): Engineering write-ups, movie notes, book notes, and diaries.`,
    `- [System & SOP](${SITE.url}/engineering/): Complete platform architecture, AI agentic loop, Dual-Track PC & Phone SOP, ADRs, Build Logs, and Roadmap.`,
    `- [Collections](${SITE.url}/collections/): Cat albums and image-based music sheet library.`,
    `- [About](${SITE.url}/about/): Physics → Applied AI narrative and /now page.`,
    `- [Contact](${SITE.url}/contact/): Direct email, GitHub, and LinkedIn.`,
    '',
    '## Featured & Recent Work',
    ...projects.slice(0, 8).map((p) => `- [${p.data.title}](${SITE.url}/work/${p.id}/): ${p.data.summary}`),
    '',
    '## Recent Notes',
    ...notes.slice(0, 10).map((n) => `- [${n.data.title}](${SITE.url}/notes/${n.id}/) (${n.data.type}): ${n.data.summary}`),
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
