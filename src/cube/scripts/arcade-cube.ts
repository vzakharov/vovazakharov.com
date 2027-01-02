/**
 * Shoots the arcade machines of `/cube` on the dev server: the arcade floor
 * from a doorway, one of its cabinets from where a body stands and from its
 * seat, on a desk's screen and a phone's, the seat again as the player is
 * absorbed, and a stray cabinet on another floor; then the floor and the
 * cabinet still dark, and a sheet of it and the next three coming on. Chromium
 * runs WebGPU on SwiftShader, so the frames say what the scene draws, not how
 * fast.
 *
 *   pnpm arcade:cube                      # every frame, to tmp/cube/arcade/
 *   pnpm arcade:cube --only seat,stand    # those
 *   pnpm arcade:cube --floor 34 --nth 2   # the third of another floor's
 *   pnpm arcade:cube --out <dir>          # frames there instead
 */

import path from 'node:path';

import type { Pose } from '@/cube/entities/world';
import { absorbedAfter, seatAt } from '@/cube/pages/cube/index.node-safe';

import { BEFORE_GLASS, cabinetOf, standing } from './lib/cabinets';
import { PHONE, VIEWPORT, withCubePage } from './lib/cube-page';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn, timesInTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/arcade'),
);
const FLOOR = Number(flag('floor') ?? 10);
const NTH = Number(flag('nth') ?? 0);
const TALL = Number(flag('tall') ?? VIEWPORT.height);
const VIEW = { width: Math.round((TALL * 16) / 10), height: TALL };

const lone = cabinetOf(Number(flag('lone') ?? 5), 0);
const one = cabinetOf(FLOOR, NTH);
const upright = standing(one, BEFORE_GLASS);
const onPhone = PHONE.width / PHONE.height;

const SHOTS = {
  room: standing(one, 0.75, 0.35),
  stand: standing(one, BEFORE_GLASS, -0.3),
  seat: seatAt(one, upright, VIEW.width / VIEW.height),
  lone: standing(lone, 0.6, 0.4),
} satisfies Record<string, Pose>;

/** How many metres off the machines are on in each frame of one before the eye coming on: as a dot, a line, and the picture it opens onto. */
const COMING_ON = [2.2, 4, 5.4, 6.8];

/** How many cabinets on from the first are shot coming on, each in a way of its own. */
const WAKERS = [0, 1, 2, 3];

/** Seconds of play the fading lens is shot after. */
const FADING = [0, 1, 2.5, 5];

const asked = flag('only')?.split(',');
const isAsked = (what: string): boolean => asked?.includes(what) ?? true;
const file = (what: string): string => path.join(FRAMES, `cube-${what}.jpg`);

await withCubePage(async ({ shoot, sheet, asPhone }) => {
  /** Shoots a view new to the eye, whose machines take a few frames to find their games and light their names. */
  const settled = async (...shot: Parameters<typeof shoot>) =>
    timesInTurn(4, async () => shoot(...shot));
  await inTurn(
    Object.entries(SHOTS).filter(([what]) => isAsked(what)),
    async ([what, pose]) => settled(file(what), pose),
  );
  if (isAsked('off')) {
    const dark = { liveWithin: 0 };
    await shoot(file('off-room'), SHOTS.room, dark);
    await shoot(file('off-stand'), SHOTS.stand, dark);
  }
  if (isAsked('coming-on')) {
    const wakers = WAKERS.map((on) =>
      standing(cabinetOf(FLOOR, NTH + on), BEFORE_GLASS),
    );
    // The others find their games while they are still a dot and a line.
    await settled(file('on'), upright);
    await sheet(
      path.join(FRAMES, 'cube-coming-on.webp'),
      wakers.flatMap((pose) =>
        COMING_ON.map((liveWithin) => ({
          staged: [pose, { liveWithin }] as const,
          prompt: null,
        })),
      ),
      COMING_ON.length,
      [Math.round(VIEW.width / 2), Math.round(VIEW.height * 0.6)],
    );
  }
  if (isAsked('fading')) {
    await inTurn(FADING, async (seconds) =>
      (seconds === 0 ? settled : shoot)(
        file(`fading-${String(seconds)}s`),
        SHOTS.seat,
        { absorbed: absorbedAfter(seconds) },
      ),
    );
  }
  if (!isAsked('phone')) return;
  await asPhone();
  await settled(file('phone'), seatAt(one, upright, onPhone));
}, VIEW);
