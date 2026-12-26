#!/usr/bin/env node
/**
 * Track C: Smart Markdown / Obsidian / Notion Knowledge Base Importer
 *
 * Imports a folder (or single .md file) of Obsidian, Notion-exported, or plain Markdown notes
 * into `src/content/notes/` while:
 *  - STRICTLY preserving original creation date (YAML `date`/`created`/`created_time` -> file birthtime -> mtime)
 *  - Preserving `[[wikilinks]]` and converting Obsidian embeds `![[img.png]]`
 *  - Copying relative local images into `public/images/uploads/kb-*` and rewriting paths
 *  - Normalizing YAML frontmatter to match Astro's `src/content.config.ts` schema
 *
 * Usage:
 *   node scripts/import-kb.mjs <source-dir-or-file> [--type=engineering|diary|book|movie] [--tag=obsidian] [--dry-run]
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NOTES_DIR = path.join(ROOT, 'src', 'content', 'notes');
const UPLOADS_DIR = path.join(ROOT, 'public', 'images', 'uploads');

const args = process.argv.slice(2);
const srcArg = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
const defaultType = (args.find((a) => a.startsWith('--type='))?.split('=')[1] || 'engineering').trim();
const extraTag = (args.find((a) => a.startsWith('--tag='))?.split('=')[1] || 'imported-kb').trim();

if (!srcArg) {
  console.log('Usage: node scripts/import-kb.mjs <source-dir-or-file> [--type=engineering|diary|book|movie] [--tag=obsidian] [--dry-run]');
  process.exit(1);
}

const VALID_TYPES = new Set(['engineering', 'build-log', 'movie', 'book', 'diary']);
const noteType = VALID_TYPES.has(defaultType) ? defaultType : 'engineering';

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\.md$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'note';
}

function escYaml(s) {
  return String(s || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ').trim();
}

function detectLang(text) {
  const hasCjk = /[\u4e00-\u9fff]/.test(text);
  const hasLat = /[A-Za-z]{4,}/.test(text);
  if (hasCjk && hasLat) return 'bilingual';
  if (hasCjk) return 'zh-Hant';
  return 'en';
}

function parseSimpleFrontmatter(raw) {
  if (!raw.startsWith('---')) return { fm: {}, body: raw };
  const end = raw.indexOf('\n---', 3);
  if (end === -1) return { fm: {}, body: raw };
  const block = raw.slice(3, end).trim();
  const body = raw.slice(end + 4).replace(/^\r?\n/, '');
  const fm = {};
  for (const line of block.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!m) continue;
    fm[m[1].trim().toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return { fm, body };
}

function extractDate(fm, filePath) {
  for (const k of ['date', 'created', 'created_time', 'createdat', 'dateadded']) {
    const v = fm[k];
    if (v) {
      const m = v.match(/(\d{4}-\d{2}-\d{2})/);
      if (m) return m[1];
      const dt = new Date(v);
      if (!Number.isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
    }
  }
  const st = fs.statSync(filePath);
  const birth = st.birthtimeMs && st.birthtimeMs > 0 ? st.birthtime : st.mtime;
  return birth.toISOString().slice(0, 10);
}

function walkMarkdown(target) {
  const st = fs.statSync(target);
  if (st.isFile()) return target.endsWith('.md') ? [target] : [];
  const out = [];
  for (const ent of fs.readdirSync(target, { withFileTypes: true })) {
    if (ent.name.startsWith('.') || ent.name === 'node_modules') continue;
    const full = path.join(target, ent.name);
    if (ent.isDirectory()) out.push(...walkMarkdown(full));
    else if (ent.isFile() && ent.name.endsWith('.md')) out.push(full);
  }
  return out;
}

const files = walkMarkdown(path.resolve(srcArg));
console.log(`Found ${files.length} Markdown file(s) in ${srcArg}${dryRun ? ' [DRY RUN]' : ''}`);
if (!dryRun) {
  fs.mkdirSync(NOTES_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

let imported = 0;
for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8');
  const { fm, body: rawBody } = parseSimpleFrontmatter(raw);
  const baseName = path.basename(file, '.md');
  const h1Match = rawBody.match(/^#\s+(.+)$/m);
  const title = fm.title || (h1Match ? h1Match[1].trim() : baseName.replace(/[-_]+/g, ' '));
  const dateStr = extractDate(fm, file);
  const slug = slugify(`${dateStr.slice(0, 4)}-${baseName}`);
  const dir = path.dirname(file);

  // Rewrite relative Markdown & Obsidian image links (`![](img.png)` and `![[img.png]]`)
  let body = rawBody.replace(/!\[\[([^\]|]+\.(?:png|jpe?g|webp|gif))(?:\|[^\]]*)?\]\]/gi, (_, imgName) => `![${imgName}](${imgName})`);
  body = body.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (full, alt, href) => {
    const cleanHref = href.trim().replace(/^<|>$/g, '');
    if (/^(https?:|\/images\/|data:)/i.test(cleanHref)) return full;
    const absImg = path.resolve(dir, decodeURIComponent(cleanHref));
    if (!fs.existsSync(absImg) || !fs.statSync(absImg).isFile()) return full;
    const safeName = `kb-${slug.slice(0, 28)}-${path.basename(absImg).replace(/[^a-zA-Z0-9._-]+/g, '-')}`;
    if (!dryRun) fs.copyFileSync(absImg, path.join(UPLOADS_DIR, safeName));
    return `![${alt || path.basename(absImg)}](/images/uploads/${safeName})`;
  });

  const plainSummary =
    fm.summary ||
    body
      .replace(/^#.*$/gm, '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/[#>*_`[\]()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140) ||
    title;

  const tags = [extraTag];
  if (fm.tags) {
    for (const t of fm.tags.replace(/^\[|\]$/g, '').split(',')) {
      const clean = t.trim().replace(/^["'#]+|["']+$/g, '');
      if (clean && !tags.includes(clean)) tags.push(clean);
    }
  }
  const lang = detectLang(`${title} ${body}`);
  const dest = path.join(NOTES_DIR, `${slug}.md`);

  const outMd = [
    '---',
    `title: "${escYaml(title)}"`,
    `date: ${dateStr}`,
    `type: "${VALID_TYPES.has(fm.type) ? fm.type : noteType}"`,
    `lang: "${lang}"`,
    `summary: "${escYaml(plainSummary)}"`,
    `tags: [${tags.slice(0, 8).map((t) => `"${escYaml(t)}"`).join(', ')}]`,
    '---',
    '',
    body.trim(),
    '',
  ].join('\n');

  console.log(`  ${dryRun ? '[preview]' : '[write]'} ${dateStr} | ${path.relative(ROOT, dest)}  ("${title}")`);
  if (!dryRun) fs.writeFileSync(dest, outMd, 'utf8');
  imported += 1;
}

console.log(`\nDone: ${imported} note(s) ${dryRun ? 'previewed' : 'imported'}.`);
