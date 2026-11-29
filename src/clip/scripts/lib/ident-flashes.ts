import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import type { Sized } from '@/kernel/shared/typings';

import { cached, CLIP_TMP } from './song-file';

/**
 * The channel ident's footage — the «Г.Б.» biscuit on black, shot vertical —
 * from `vovas-music/lebed` at the commit that added it.
 */
const LEBED =
  'https://raw.githubusercontent.com/vovas-music/lebed/161d879e7e1e9dd0e1c7299ddf4bc5b8fc92fe6d/Media/';
const FOOTAGE = {
  glitching: '20260123_1641_01kfnhby0yepytvtjyjwdnygm8.mp4',
  turning: '20260123_1641_01kfnhcadffeqtxbarxmcssfrb.mp4',
  burning: '20260123_1644_01kfnhfe54e7p9amgqfnvq9p3e.mp4',
} as const;

/** A flash of the ident: from a song time, the footage it shows and where in it. */
type Flash = {
  from: number;
  footage: keyof typeof FOOTAGE;
  at: number;
};

// The story's flashes, each over its whole frame for `FLASH_FRAMES`: on the
// kicks between the chant's «Хорошо»s, so the chant is not cut into.
const STORY_FLASHES: readonly Flash[] = [
  { from: 63.55, footage: 'glitching', at: 7.3 },
  { from: 65.34, footage: 'turning', at: 9.5 },
  { from: 67.65, footage: 'burning', at: 12 },
  { from: 69.44, footage: 'glitching', at: 10 },
  { from: 71.51, footage: 'turning', at: 12.4 },
];
const FLASH_FRAMES = 8;

const FLASH_DIR = path.join(CLIP_TMP, 'ident-flashes');

/** Flash `n`'s frames cut from its footage to fill `size`, as numbered PNGs in a directory of their own. */
async function cut(
  { footage, at }: Flash,
  n: number,
  { width, height }: Sized,
  fps: number,
): Promise<string> {
  const source = await cached(`${LEBED}${FOOTAGE[footage]}`);
  const dir = path.join(FLASH_DIR, String(n));
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const fill = `scale=${String(width)}:${String(height)}:force_original_aspect_ratio=increase,crop=${String(width)}:${String(height)}`;
  const cutting = spawnSync(
    'ffmpeg',
    [
      ['-v', 'error', '-y', '-ss', String(at), '-i', source],
      ['-vf', `fps=${String(fps)},${fill}`],
      ['-frames:v', String(FLASH_FRAMES), path.join(dir, '%02d.png')],
    ].flat(),
    { stdio: 'inherit' },
  );
  if (cutting.status !== 0)
    throw new Error(`ffmpeg failed on flash ${String(n)}`);
  return dir;
}

/**
 * The ident's frames for the story, cut once: for a song time, the PNG that
 * takes the story's whole frame there, or undefined where the story is drawn.
 */
export async function storyFlashes(
  size: Sized,
  fps: number,
): Promise<(t: number) => string | undefined> {
  const dirs = await Promise.all(
    STORY_FLASHES.map(async (flash, n) => cut(flash, n, size, fps)),
  );
  const frameIn = (t: number, from: number): number =>
    Math.floor((t - from) * fps + 1e-6);
  const flashing = (t: number, from: number): boolean => {
    const frame = frameIn(t, from);
    return frame >= 0 && frame < FLASH_FRAMES;
  };
  return (t) => {
    const n = STORY_FLASHES.findIndex(({ from }) => flashing(t, from));
    const flash = STORY_FLASHES[n];
    const dir = dirs[n];
    return flash !== undefined && dir !== undefined
      ? path.join(
          dir,
          `${String(frameIn(t, flash.from) + 1).padStart(2, '0')}.png`,
        )
      : undefined;
  };
}
