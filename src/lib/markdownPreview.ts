/**
 * Shared GFM + Obsidian Wikilink Markdown preview & safe cell splitter for Studio.
 * Uses micromark + micromark-extension-gfm (same parser family as Astro) so tables,
 * ordered/nested lists, task lists, strikethrough, footnotes, autolinks, horizontal rules,
 * code blocks, and bilingual <div lang="zh-Hant"> blocks match the live site.
 */
import { micromark } from 'micromark';
import { gfm, gfmHtml } from 'micromark-extension-gfm';

export interface WikiTarget {
  title: string;
  href: string;
  kind?: string;
}

function escapeAttr(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Strip dangerous tags and inline event handlers while keeping harmless editorial HTML
 * like <div lang="zh-Hant">, <br>, <sup>, <sub>, <kbd>, <details>, <summary>.
 */
function sanitizeHtml(html: string): string {
  return html
    .replace(/<(script|iframe|object|embed|style|form|input|button|textarea|select)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|style|meta|link|base)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, ' $1="#"');
}

/**
 * Convert Obsidian-style [[slug]] or [[slug|Label]] wikilinks outside code fences/spans
 * into Markdown links backed by the live Studio collections map.
 */
function expandWikilinks(md: string, wikiMap?: Map<string, WikiTarget>): string {
  const tokens: string[] = [];
  const stash = (s: string) => {
    const idx = tokens.length;
    tokens.push(s);
    return `@@WIKI_CODE_${idx}@@`;
  };

  // Protect fenced code blocks (``` or ~~~)
  let out = md.replace(/(^|\n)(```+|~~~+)[\s\S]*?\n\2[^\n]*(?=\n|$)/g, (m) => stash(m));
  // Protect inline code spans
  out = out.replace(/`[^`\n]+`/g, (m) => stash(m));

  // Replace [[slug]] and [[slug|Custom Label]]
  out = out.replace(/\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/g, (_match, rawSlug, rawHash, rawLabel) => {
    const slug = String(rawSlug || '').trim();
    const key = slug.toLowerCase();
    const hash = rawHash ? `#${encodeURIComponent(String(rawHash).trim().toLowerCase().replace(/\s+/g, '-'))}` : '';
    const hit = wikiMap?.get(key);
    if (hit) {
      const label = String(rawLabel || hit.title || slug).trim();
      return `<a href="${escapeAttr(hit.href + hash)}" target="_blank" rel="noopener" class="studio-wikilink" title="Open ${escapeAttr(hit.title)}">${escapeAttr(label)}</a>`;
    }
    const label = String(rawLabel || slug).trim();
    return `<a href="/notes/${encodeURIComponent(slug)}/${hash}" target="_blank" rel="noopener" class="studio-wikilink studio-wikilink-missing" title="Unresolved link: [[${escapeAttr(slug)}]]">${escapeAttr(label)}</a>`;
  });

  tokens.forEach((tok, i) => {
    out = out.replace(`@@WIKI_CODE_${i}@@`, () => tok);
  });
  return out;
}

/**
 * Render Markdown to editorial HTML identical to Astro's GFM pipeline,
 * with bilingual <div lang="zh-Hant"> support and resolved [[wikilinks]].
 */
export function renderStudioMarkdown(md: string, wikiMap?: Map<string, WikiTarget>): string {
  const source = String(md || '');
  if (!source.trim()) {
    return '<p class="text-xs text-[var(--muted)] italic">Empty block — click to type Markdown</p>';
  }
  const withWiki = expandWikilinks(source, wikiMap);
  const rawHtml = micromark(withWiki, {
    allowDangerousHtml: true,
    allowDangerousProtocol: false,
    extensions: [gfm()],
    htmlExtensions: [gfmHtml()],
  });
  return sanitizeHtml(rawHtml);
}

/**
 * Split Markdown body into notebook cells ONLY at top-level `## ` headings
 * outside fenced code blocks (` ``` ` / `~~~`).
 * NEVER splits on `---`, so horizontal rules are 100% preserved across saves!
 */
export function splitBodyIntoCells(body: string): string[] {
  const normalized = String(body || '').replace(/\r\n/g, '\n');
  if (!normalized.trim()) return [];

  const lines = normalized.split('\n');
  const sections: string[] = [];
  let buf: string[] = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  for (const line of lines) {
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      const ch = fenceMatch[1][0];
      const len = fenceMatch[1].length;
      if (!inFence) {
        inFence = true;
        fenceChar = ch;
        fenceLen = len;
      } else if (ch === fenceChar && len >= fenceLen && /^\s*$/.test(line.slice(fenceMatch[0].length))) {
        inFence = false;
        fenceChar = '';
        fenceLen = 0;
      }
      buf.push(line);
      continue;
    }

    if (!inFence && /^##\s+/.test(line) && buf.some((l) => l.trim().length > 0)) {
      sections.push(buf.join('\n').trim());
      buf = [line];
    } else {
      buf.push(line);
    }
  }

  if (buf.some((l) => l.trim().length > 0)) {
    sections.push(buf.join('\n').trim());
  }
  return sections;
}
