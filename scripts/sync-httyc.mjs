import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTTYC = process.env.HTTYC_DIR || path.resolve(WEB, '../HTTYC');
const VENDOR = path.join(WEB, 'src/vendor/httyc');

const files = [
  ['dist/httyc.es.js', 'httyc.es.js'],
  ['dist/httyc-3d.es.js', 'httyc-3d.es.js'],
  ['dist/httyc.css', 'httyc.css'],
  ['dist/index.d.ts', 'index.d.ts'],
  ['character/packs/noir/character.json', 'noir.character.json'],
];

fs.mkdirSync(VENDOR, { recursive: true });
for (const [srcRel, dstName] of files) {
  const src = path.join(HTTYC, srcRel);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing ${src}. Build HTTYC first: (cd ${HTTYC} && npm run build)`);
  }
  fs.copyFileSync(src, path.join(VENDOR, dstName));
  console.log(`Synced ${srcRel} -> src/vendor/httyc/${dstName}`);
}

const soundSrcDir = path.join(HTTYC, 'dist/sounds');
const soundDstDir = path.join(WEB, 'public/sounds/httyc');
if (fs.existsSync(soundSrcDir)) {
  fs.mkdirSync(soundDstDir, { recursive: true });
  for (const fn of fs.readdirSync(soundSrcDir)) {
    fs.copyFileSync(path.join(soundSrcDir, fn), path.join(soundDstDir, fn));
    console.log(`Synced dist/sounds/${fn} -> public/sounds/httyc/${fn}`);
  }
}

const stickerSrcDir = path.join(HTTYC, 'dist/stickers');
const stickerDstDir = path.join(WEB, 'public/images/httyc/stickers');
if (fs.existsSync(stickerSrcDir)) {
  fs.mkdirSync(stickerDstDir, { recursive: true });
  let count = 0;
  for (const fn of fs.readdirSync(stickerSrcDir)) {
    if (!fn.endsWith('.gif')) continue;
    fs.copyFileSync(path.join(stickerSrcDir, fn), path.join(stickerDstDir, fn));
    count++;
  }
  console.log(`Synced ${count} sticker GIFs -> public/images/httyc/stickers/`);
}
