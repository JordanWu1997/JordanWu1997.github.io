#!/usr/bin/env node
/**
 * Dual-Track Headless Visual Verification (PC 1280x800 & Phone 390x844)
 * Uses installed headless Firefox or Chromium to render live pages from http://127.0.0.1:8000,
 * captures PNG screenshots into docs/logs/screenshots/, and writes docs/logs/latest-visual.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const SHOT_DIR = path.join(ROOT, 'docs', 'logs', 'screenshots');
const REPORT_FILE = path.join(ROOT, 'docs', 'logs', 'latest-visual.md');
const BASE_URL = process.env.VISUAL_BASE_URL || 'http://127.0.0.1:8000';

fs.mkdirSync(SHOT_DIR, { recursive: true });

function detectBrowser() {
  for (const bin of ['chromium', 'chromium-browser', 'google-chrome']) {
    const r = spawnSync('which', [bin], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return { kind: 'chromium', bin: r.stdout.trim() };
  }
  const ff = spawnSync('which', ['firefox'], { encoding: 'utf8' });
  if (ff.status === 0 && ff.stdout.trim()) return { kind: 'firefox', bin: ff.stdout.trim() };
  return null;
}

const targets = [
  { track: 'Track A (PC)', name: 'pc-home', route: '/', w: 1280, h: 800 },
  { track: 'Track A (PC)', name: 'pc-rag-demo', route: '/work/local-llm-rag-agentic/', w: 1280, h: 800 },
  { track: 'Track A (PC)', name: 'pc-resume', route: '/resume/?for=Demo+Team&lens=llm', w: 1280, h: 800 },
  { track: 'Track A (PC)', name: 'pc-contact', route: '/contact/', w: 1280, h: 800 },
  { track: 'Track A (PC)', name: 'pc-engineering', route: '/engineering/', w: 1280, h: 800 },
  { track: 'Track B (Phone)', name: 'phone-home', route: '/', w: 390, h: 844 },
  { track: 'Track B (Phone)', name: 'phone-rag-demo', route: '/work/local-llm-rag-agentic/', w: 390, h: 844 },
  { track: 'Track B (Phone)', name: 'phone-contact', route: '/contact/', w: 390, h: 844 },
  { track: 'Track B (Phone)', name: 'phone-engineering', route: '/engineering/', w: 390, h: 844 },
];

const browser = detectBrowser();
const rows = [];
let failed = 0;

if (!browser) {
  console.log('[WARN] No headless browser (chromium/firefox) found; recording skipped visual report.');
  const md = `# Visual Verification Report — ${new Date().toISOString()}\n\n**Status:** \`SKIPPED (no headless browser binary installed)\`\n\nInstall \`chromium\` or \`firefox\` to enable automated PC + Phone screenshot verification.\n`;
  fs.writeFileSync(REPORT_FILE, md, 'utf8');
  process.exit(0);
}

console.log(`=== Dual-Track Headless Visual Verification (${browser.kind}: ${browser.bin}) ===`);

for (const t of targets) {
  const outPng = path.join(SHOT_DIR, `${t.name}.png`);
  if (fs.existsSync(outPng)) fs.unlinkSync(outPng);
  const url = `${BASE_URL}${t.route}`;
  let ok = false;
  let detail = '';
  try {
    if (browser.kind === 'chromium') {
      execFileSync(
        browser.bin,
        ['--headless', '--disable-gpu', '--no-sandbox', `--window-size=${t.w},${t.h}`, `--screenshot=${outPng}`, url],
        { timeout: 20000, stdio: 'ignore' }
      );
    } else {
      execFileSync(
        browser.bin,
        ['--headless', `--window-size=${t.w},${t.h}`, '--screenshot', outPng, url],
        { timeout: 35000, stdio: 'ignore', env: { ...process.env, MOZ_HEADLESS: '1' } }
      );
    }
    const stat = fs.existsSync(outPng) ? fs.statSync(outPng) : null;
    if (stat && stat.size > 5000) {
      ok = true;
      detail = `${t.w}x${t.h} PNG rendered (${Math.round(stat.size / 1024)} KB) -> docs/logs/screenshots/${t.name}.png`;
    } else {
      detail = 'Screenshot missing or blank (< 5 KB)';
    }
  } catch (err) {
    detail = `Render error: ${err.message.slice(0, 120)}`;
  }
  if (!ok) failed++;
  rows.push({ ...t, ok, detail });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] [${t.track}] ${t.route} (${t.w}x${t.h}) — ${detail}`);
}

const md = [
  `# Visual Verification Report — ${new Date().toISOString()}`,
  '',
  `**Engine:** \`${browser.kind}\` · **Status:** \`${failed === 0 ? 'ALL VISUAL CHECKS PASS' : `${failed} FAILED`}\` (${rows.length - failed}/${rows.length})`,
  '',
  '| Track | Route | Viewport | Result | Artifact |',
  '|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.track} | \`${r.route}\` | \`${r.w}×${r.h}\` | ${r.ok ? 'PASS' : 'FAIL'} | ${r.detail} |`),
  '',
].join('\n');

fs.writeFileSync(REPORT_FILE, md, 'utf8');
console.log(`\nSummary: ${rows.length - failed}/${rows.length} visual checks passed. Report -> docs/logs/latest-visual.md`);
if (failed > 0) process.exit(1);
