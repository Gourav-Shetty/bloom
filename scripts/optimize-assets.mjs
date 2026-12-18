#!/usr/bin/env node
/**
 * Converts BLOOM's watercolor PNG art to WebP (quality 82, alpha preserved).
 *
 * Scans public/assets and src/assets, writes each .webp next to its .png and
 * prints a before/after size table. Idempotent: a .webp newer than its source
 * is skipped, so the script is safe to re-run. Screenshots (served from
 * docs/screenshots) and the PWA icon stay PNG; converted originals are removed
 * with `git rm` once every reference points at the WebP.
 *
 * Usage: npm run assets
 */
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

export const ASSET_DIRS = ['public/assets', 'src/assets'];
/**
 * Files that stay PNG: the web manifest and the favicon require the icon to be
 * PNG, and hero.png is a tiny unused asset that WebP would only make bigger.
 */
export const KEEP_PNG = new Set([
  path.normalize('public/assets/wreath.png'),
  path.normalize('src/assets/hero.png'),
]);
export const QUALITY = 82;

export function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function isUpToDate(source, target) {
  try {
    const [src, out] = await Promise.all([stat(source), stat(target)]);
    return out.mtimeMs >= src.mtimeMs;
  } catch {
    return false;
  }
}

export async function optimizeAssets({
  dirs = ASSET_DIRS,
  keepPng = KEEP_PNG,
  quality = QUALITY,
  log = console.log,
} = {}) {
  const rows = [];
  let skipped = 0;

  for (const dir of dirs) {
    let entries;
    try {
      entries = await readdir(dir);
    } catch {
      continue; // asset folder absent (e.g. a checkout without the art)
    }
    for (const name of entries.sort()) {
      if (!name.toLowerCase().endsWith('.png')) continue;
      if (name.startsWith('screenshot')) continue;
      const source = path.join(dir, name);
      if (keepPng.has(path.normalize(source))) continue;
      const target = source.replace(/\.png$/i, '.webp');
      if (await isUpToDate(source, target)) {
        skipped += 1;
        continue;
      }
      const before = (await stat(source)).size;
      await sharp(source).webp({ quality }).toFile(target);
      const after = (await stat(target)).size;
      rows.push({ file: source.split(path.sep).join('/'), before, after });
    }
  }

  if (rows.length === 0) {
    log(skipped > 0 ? `All assets are up to date (${skipped} skipped).` : 'All assets are up to date.');
    return { rows, skipped };
  }

  const fileWidth = Math.max(...rows.map((row) => row.file.length), 'total'.length);
  const rule = '-'.repeat(fileWidth + 38);
  const table = [
    `${'file'.padEnd(fileWidth)}  ${'PNG'.padStart(9)}  ${'WebP'.padStart(9)}  ${'saved'.padStart(6)}`,
    rule,
    ...rows.map(
      ({ file, before, after }) =>
        `${file.padEnd(fileWidth)}  ${formatBytes(before).padStart(9)}  ${formatBytes(after).padStart(9)}  ${`${(100 * (1 - after / before)).toFixed(1)}%`.padStart(6)}`,
    ),
  ];
  const totalBefore = rows.reduce((sum, row) => sum + row.before, 0);
  const totalAfter = rows.reduce((sum, row) => sum + row.after, 0);
  table.push(rule);
  table.push(
    `${'total'.padEnd(fileWidth)}  ${formatBytes(totalBefore).padStart(9)}  ${formatBytes(totalAfter).padStart(9)}  ${`${(100 * (1 - totalAfter / totalBefore)).toFixed(1)}%`.padStart(6)}`,
  );
  if (skipped > 0) {
    table.push(`(${skipped} up-to-date asset${skipped === 1 ? '' : 's'} skipped)`);
  }

  log('Asset optimization (WebP q82, alpha preserved)');
  log(table.join('\n'));
  return { rows, skipped };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  await optimizeAssets();
}
