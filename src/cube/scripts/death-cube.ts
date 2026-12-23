/**
 * Shoots the death of `/cube` on the dev server, moment by moment, for a
 * player who was looking away from what killed them.
 *
 *   pnpm death:cube                 # frames to tmp/cube/death/, at half size
 *   pnpm death:cube --only dark    # those whose names hold one of these
 *   pnpm death:cube --full          # at the page's own size
 *   pnpm death:cube --out <dir>     # frames there instead
 */

import path from 'node:path';

import type { Death } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { someoneAt } from '@/cube/features/happenings';
import { dyingAt, eyeOf } from '@/cube/pages/cube/index.node-safe';

import { VIEWPORT, withCubePage } from './lib/cube-page';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/death'),
);

/** A death in the middle of `room`, by a being come from the east of a player facing west. */
function deathIn(room: string): Death {
  const at = { room, v: 0.5, eyeAbove: EYE_HEIGHT, scale: 1, yaw: Math.PI };
  return {
    pose: { ...at, u: 0.45 },
    by: { ...at, u: 0.61 },
    at: 29_000_000 * 60_000,
  };
}

const ROOMS = { lit: '6/3/4', dark: '7/3/4' };
const SECONDS_IN = [0, 0.2, 0.45, 0.9, 1.2, 1.4, 1.5, 1.65, 1.8];

/** The file `t` seconds into the death in room `what` is saved as. */
const frameOf = (what: string, t: number): string =>
  `${what}-${t.toFixed(2)}.jpg`;

/** Those whose names hold one of these. */
const ONLY = flag('only')?.split(',') ?? [''];

const { width, height } = VIEWPORT;

await withCubePage(
  async ({ setClock, shoot }) => {
    await inTurn(Object.entries(ROOMS), async ([what, room]) => {
      const death = deathIn(room);
      const wanted = SECONDS_IN.filter((t) =>
        ONLY.some((part) => frameOf(what, t).includes(part)),
      );
      await inTurn(wanted, async (t) => {
        const { pose, killer, epochMs } = dyingAt(death, eyeOf(death), t, {
          still: false,
        });
        await setClock(epochMs);
        await shoot(path.join(FRAMES, frameOf(what, t)), pose, {
          moving: someoneAt(killer, epochMs),
        });
      });
    });
  },
  process.argv.includes('--full')
    ? VIEWPORT
    : { width: width / 2, height: height / 2 },
);
