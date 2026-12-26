#!/usr/bin/env node
/**
 * Scaffold a new standardized Build Log from docs/sop/templates/DEV_LOG_TEMPLATE.md
 * Usage: npm run new:log -- "short-slug" "Milestone Title"
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NOTES_DIR = path.join(ROOT, 'src', 'content', 'notes');
const TEMPLATE = path.join(ROOT, 'docs', 'sop', 'templates', 'DEV_LOG_TEMPLATE.md');

const slugArg = (process.argv[2] || 'iteration').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
const titleArg = process.argv[3] || 'Engineering Iteration';
const today = new Date().toISOString().slice(0, 10);

const existing = fs
  .readdirSync(NOTES_DIR)
  .filter((f) => f.startsWith('build-log-') && f.endsWith('.md'));
const nextNum = String(existing.length + 1).padStart(2, '0');
const changeId = `CHG-${today.replace(/-/g, '')}-01`;

let content = fs.readFileSync(TEMPLATE, 'utf8');
content = content
  .replace(/Build Log #NN: <Concise Milestone Title>/g, `Build Log #${nextNum}: ${titleArg}`)
  .replace(/YYYY-MM-DD/g, today)
  .replace(/LOG-NN/g, `LOG-${nextNum}`)
  .replace(/CHG-YYYYMMDD-NN/g, changeId);

const outFile = path.join(NOTES_DIR, `build-log-${today}-${slugArg}.md`);
if (fs.existsSync(outFile)) {
  console.error(`File already exists: ${outFile}`);
  process.exit(1);
}
fs.writeFileSync(outFile, content, 'utf8');
console.log(`Created standardized build log: ${path.relative(ROOT, outFile)} (LOG-${nextNum}, ${changeId})`);
