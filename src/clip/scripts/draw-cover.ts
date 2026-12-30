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
import { z } from 'zod';

import { CLIP_TMP } from './lib/song-file';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { dataUrlBytes, drawInPage } from '@/scene/scripts/lib/drawn-page';

const SIDE = 3000;
/** The site's covers are 600px squares, the size every other cover is cut to. */
const SITE_SIDE = 600;
const MASTER = path.join(CLIP_TMP, 'horowo-cover.png');
const SITE_COVER = path.join(
  REPO_ROOT,
  'sites/vova/public/music/assets/covers/horowo.jpg',
);
const PAGE_DIR = path.join(CLIP_TMP, 'cover-page');

/** The page's entry: the cover drawn on a canvas, its PNG left for the script to take. */
const ENTRY = `import { penAt } from '@/clip/shared/ink';
import { COVER_SIDE, meadowCover } from '@/clip/widgets/meadow-party';
const canvas = document.createElement('canvas');
canvas.width = canvas.height = ${String(SIDE)};
const ctx = canvas.getContext('2d');
ctx.scale(${String(SIDE)} / COVER_SIDE, ${String(SIDE)} / COVER_SIDE);
meadowCover(penAt(ctx, 0));
Object.assign(globalThis, { drawn: canvas.toDataURL('image/png') });
`;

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

const cover = await drawInPage(ENTRY, PAGE_DIR, z.string());
fs.writeFileSync(MASTER, dataUrlBytes(cover));
jpeg(MASTER, SITE_COVER, SITE_SIDE);
for (const file of [MASTER, SITE_COVER]) {
  process.stdout.write(`${path.relative(REPO_ROOT, file)}\n`);
}
