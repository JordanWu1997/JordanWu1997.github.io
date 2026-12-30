import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { publishedEntries } from '../../lib/publication.js';

function escXml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapLines(text: string, maxChars = 34, maxLines = 3): string[] {
  const words = String(text || '').trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxChars) {
      cur = (cur + ' ' + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length + 2) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, maxChars - 1).trimEnd() + '…';
  }
  return lines.length ? lines : ['Kuan-Hsien Wu'];
}

export async function getStaticPaths() {
  const [allProjects, allNotes] = await Promise.all([getCollection('projects'), getCollection('notes')]);
  const projects = publishedEntries(allProjects);
  const notes = publishedEntries(allNotes);
  const paths: { params: { slug: string }; props: { title: string; eyebrow: string; meta: string; tags: string[] } }[] = [];

  for (const p of projects) {
    paths.push({
      params: { slug: `work/${p.id}` },
      props: {
        title: p.data.title,
        eyebrow: `CASE STUDY · ${p.data.category.replace('-', ' ').toUpperCase()}`,
        meta: `${p.data.period}${p.data.organization ? ` · ${p.data.organization}` : ''}`,
        tags: p.data.tags.slice(0, 4),
      },
    });
  }

  for (const n of notes) {
    paths.push({
      params: { slug: `notes/${n.id}` },
      props: {
        title: n.data.title,
        eyebrow: `NOTE · ${n.data.type.replace('-', ' ').toUpperCase()}`,
        meta: n.data.date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
        tags: n.data.tags.slice(0, 4),
      },
    });
  }

  return paths;
}

export const GET: APIRoute = ({ props }) => {
  const { title, eyebrow, meta, tags } = props as { title: string; eyebrow: string; meta: string; tags: string[] };
  const titleLines = wrapLines(title, 30, 3);
  const titleYStart = titleLines.length === 1 ? 290 : titleLines.length === 2 ? 255 : 225;

  const tagSvg = tags
    .map((t, i) => {
      const label = escXml(`#${t.slice(0, 18)}`);
      const x = 80 + i * 240;
      return `<g transform="translate(${x}, 488)"><rect width="222" height="40" rx="20" fill="#252522" stroke="#3d3c37" /><text x="111" y="26" text-anchor="middle" font-family="ui-monospace, monospace" font-size="18" fill="#d4d2c9">${label}</text></g>`;
    })
    .join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#141413" />
      <stop offset="100%" stop-color="#20201e" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" />
  <rect x="36" y="36" width="1128" height="558" rx="28" fill="none" stroke="#32312d" stroke-width="2" />
  <circle cx="96" cy="96" r="10" fill="#e08264" />
  <text x="122" y="103" font-family="ui-monospace, monospace" font-size="22" font-weight="600" fill="#e08264" letter-spacing="2">${escXml(eyebrow)}</text>
  <text x="1120" y="103" text-anchor="end" font-family="ui-monospace, monospace" font-size="20" fill="#9e9c94">${escXml(meta)}</text>
  ${titleLines
    .map(
      (line, idx) =>
        `<text x="80" y="${titleYStart + idx * 72}" font-family="Georgia, 'Noto Serif TC', serif" font-size="56" font-weight="600" fill="#faf9f5">${escXml(line)}</text>`
    )
    .join('\n  ')}
  ${tagSvg}
  <line x1="80" y1="548" x2="1120" y2="548" stroke="#32312d" stroke-width="1.5" />
  <text x="80" y="578" font-family="Inter, sans-serif" font-size="22" font-weight="600" fill="#faf9f5">Kuan-Hsien Wu · Applied AI &amp; Data Science</text>
  <text x="1120" y="578" text-anchor="end" font-family="ui-monospace, monospace" font-size="20" fill="#9e9c94">Astro · Local RAG · Noir AI</text>
</svg>`;

  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
