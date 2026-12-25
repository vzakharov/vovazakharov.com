/**
 * Shoots the deaths of `/cube` on the dev server, moment by moment: with the
 * back to what kills, facing it, and come back to after it.
 *
 *   pnpm death:cube                 # frames to tmp/cube/death/, at half size
 *   pnpm death:cube --only dark    # those whose names hold one of these
 *   pnpm death:cube --full          # at the page's own size
 *   pnpm death:cube --out <dir>     # frames there instead
 */

import path from 'node:path';

import type { Death } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT, RUN_SPEED } from '@/cube/shared/lib/body';
import { roomAt } from '@/cube/entities/world';
import { someoneAt } from '@/cube/features/happenings';
import { dyingAt, eyeOf, stagedDeath } from '@/cube/pages/cube/index.node-safe';

import { VIEWPORT, withCubePage } from './lib/cube-page';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/death'),
);

/** The middle of `room`, where a player stands facing west. */
const standsIn = (room: string) => ({
  room,
  u: 0.4,
  v: 0.5,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: Math.PI,
});

const AT = 29_000_000 * 60_000;

/** Deaths by a being come from the east: `seen` or not, at a player who has turned to it, or stands with their back to it. */
const DEATHS = {
  lit: { room: '6/3/4', seen: true, faces: false },
  dark: { room: '7/3/4', seen: true, faces: false },
  faced: { room: '6/3/4', seen: true, faces: true },
  returned: { room: '6/3/4', seen: false, faces: false },
};

/** Seconds in; below zero, before what kills stirs. */
const SECONDS_IN = [-0.5, 0, 0.08, 0.16, 0.24, 0.32, 0.4, 0.48, 0.56, 0.72];

function sceneOf({ room, seen, faces }: (typeof DEATHS)[keyof typeof DEATHS]) {
  const at = standsIn(room);
  const pose = faces ? { ...at, yaw: 0 } : at;
  const killer = { ...at, u: 0.74 };
  const death: Death = { pose, by: killer, at: AT };
  return stagedDeath(death, {
    pose: eyeOf(death.pose),
    pace: [0, 0],
    by: seen
      ? {
          ...roomAt(room),
          ...killer,
          going: { footfalls: 3, swiftness: RUN_SPEED },
          since: AT - 400,
        }
      : null,
    epochMs: AT,
    still: false,
  });
}

/** The file `t` seconds into the death `what` is saved as. */
const frameOf = (what: string, t: number): string =>
  `${what}-${t.toFixed(2)}.jpg`;

/** Those whose names hold one of these. */
const ONLY = flag('only')?.split(',') ?? [''];

const { width, height } = VIEWPORT;

await withCubePage(
  async ({ setClock, shoot }) => {
    await inTurn(Object.entries(DEATHS), async ([what, staged]) => {
      const scene = sceneOf(staged);
      const wanted = SECONDS_IN.filter((t) =>
        ONLY.some((part) => frameOf(what, t).includes(part)),
      );
      await inTurn(wanted, async (t) => {
        const { pose, killer, epochMs } = dyingAt(scene, t);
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
