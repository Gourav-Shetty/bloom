import { mkdtemp, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import { formatBytes, optimizeAssets } from './optimize-assets.mjs';

const tmpDirs = [];

async function makeTmpDir() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'bloom-assets-'));
  tmpDirs.push(dir);
  return dir;
}

async function writePng(file) {
  await sharp({
    create: {
      width: 64,
      height: 64,
      channels: 4,
      background: { r: 110, g: 27, b: 36, alpha: 0.5 },
    },
  })
    .png()
    .toFile(file);
}

afterEach(async () => {
  await Promise.all(tmpDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('optimizeAssets', () => {
  it('converts a PNG to WebP next to it and is idempotent', async () => {
    const dir = await makeTmpDir();
    const png = path.join(dir, 'sticker.png');
    await writePng(png);

    const logs = [];
    const first = await optimizeAssets({ dirs: [dir], keepPng: new Set(), log: (msg) => logs.push(msg) });
    expect(first.rows).toHaveLength(1);
    expect(first.rows[0].file.endsWith('sticker.png')).toBe(true);
    expect(first.rows[0].after).toBeLessThan(first.rows[0].before);
    await expect(stat(path.join(dir, 'sticker.webp'))).resolves.toBeTruthy();
    expect(logs.join('\n')).toContain('sticker.png');
    expect(logs.join('\n')).toContain('total');

    const second = await optimizeAssets({ dirs: [dir], keepPng: new Set(), log: () => {} });
    expect(second.rows).toHaveLength(0);
    expect(second.skipped).toBe(1);
  });

  it('leaves screenshots and kept PNGs alone', async () => {
    const dir = await makeTmpDir();
    await writePng(path.join(dir, 'screenshot1.png'));
    await writePng(path.join(dir, 'wreath.png'));

    await optimizeAssets({
      dirs: [dir],
      keepPng: new Set([path.normalize(path.join(dir, 'wreath.png'))]),
      log: () => {},
    });

    await expect(stat(path.join(dir, 'screenshot1.webp'))).rejects.toThrow();
    await expect(stat(path.join(dir, 'wreath.webp'))).rejects.toThrow();
  });

  it('ignores missing directories', async () => {
    const result = await optimizeAssets({ dirs: ['does/not/exist'], log: () => {} });
    expect(result.rows).toHaveLength(0);
    expect(result.skipped).toBe(0);
  });
});

describe('formatBytes', () => {
  it('formats kilobytes and megabytes', () => {
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.00 MB');
  });
});
