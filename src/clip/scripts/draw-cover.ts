/**
 * Draws the single's cover — the meadow, `meadowCover` — in headless Chromium
 * at 3000×3000, the size streaming services ask for, and writes it twice: the
 * master as a PNG under `tmp/clip/`, and the site's 600px cut as the song's
 * cover, which the tag run embeds in its files.
 *
 *   pnpm draw:cover
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { bundleEntry, inline } from './lib/bundle';
import { CLIP_TMP } from './lib/song-file';

import { withPrintOrigin } from '@/kernel/scripts/lib/print-origin';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { launch, openTab, type Tab } from '@/scene/scripts/lib/cdp';
import { watchPageErrors } from '@/scene/scripts/lib/page-errors';

const SIDE = 3000;
/** The site's covers are 600px squares, the size every other cover is cut to. */
const SITE_SIDE = 600;
const MASTER = path.join(CLIP_TMP, 'horowo-cover.png');
const SITE_COVER = path.join(
  REPO_ROOT,
  'sites/vova/public/music/assets/covers/horowo.jpg',
);
const PAGE_DIR = path.join(CLIP_TMP, 'cover-page');
/** How long the page gets to draw, and how often it is asked. */
const DRAW_TIMEOUT_MS = 30_000;
const POLL_MS = 250;

/** The page's entry: the cover drawn on a canvas, its PNG left on `window` for the script to take. */
const ENTRY = `import { penAt } from '@/clip/shared/ink';
import { COVER_SIDE, meadowCover } from '@/clip/widgets/meadow-party';
const canvas = document.createElement('canvas');
canvas.width = canvas.height = ${String(SIDE)};
const ctx = canvas.getContext('2d');
ctx.scale(${String(SIDE)} / COVER_SIDE, ${String(SIDE)} / COVER_SIDE);
meadowCover(penAt(ctx, 0));
Object.assign(globalThis, { coverPng: canvas.toDataURL('image/png') });
`;

const page = (script: string): string =>
  `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><title>Cover</title><script>${inline(script)}</script>\n`;

/** `source` scaled to a `side` square as a JPEG at `target`. */
function jpeg(source: string, target: string, side: number): void {
  const encoded = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-i',
      source,
      '-vf',
      `scale=${String(side)}:${String(side)}:flags=lanczos`,
      '-q:v',
      '2',
      target,
    ],
    { stdio: 'inherit' },
  );
  if (encoded.status !== 0) throw new Error(`ffmpeg failed on ${target}`);
}

async function draw(origin: string, errors: string[]): Promise<Buffer> {
  const browser = await launch();
  try {
    const tab = await openTab(browser, (message) => {
      errors.push(message);
    });
    await watchPageErrors(tab, (message) => {
      errors.push(message);
    });
    await tab.send('Page.navigate', { url: `${origin}/index.html` });
    const png = await waitForPng(tab, Date.now() + DRAW_TIMEOUT_MS);
    return Buffer.from(png.replace(/^data:image\/png;base64,/, ''), 'base64');
  } finally {
    await browser.close();
  }
}

/** Polls until the page has left its PNG, failing past the deadline. */
async function waitForPng(tab: Tab, deadline: number): Promise<string> {
  const png = await tab.evaluate(
    'globalThis.coverPng ?? null',
    z.string().nullable(),
  );
  if (png !== null) return png;
  if (Date.now() > deadline) throw new Error('The cover page drew nothing');
  await sleep(POLL_MS);
  return waitForPng(tab, deadline);
}

async function main(): Promise<void> {
  fs.mkdirSync(PAGE_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(PAGE_DIR, 'index.html'),
    page(await bundleEntry(ENTRY)),
  );
  const errors: string[] = [];
  let png: Buffer | undefined;
  await withPrintOrigin({ serve: 'export', dir: PAGE_DIR }, async (origin) => {
    png = await draw(origin, errors);
  });
  for (const line of errors) process.stderr.write(`${line}\n`);
  if (errors.length > 0 || png === undefined) {
    process.exitCode = 1;
    return;
  }
  fs.writeFileSync(MASTER, png);
  jpeg(MASTER, SITE_COVER, SITE_SIDE);
  for (const file of [MASTER, SITE_COVER]) {
    process.stdout.write(`${path.relative(REPO_ROOT, file)}\n`);
  }
}

await main();
