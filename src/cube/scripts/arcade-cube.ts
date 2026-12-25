/**
 * Shoots the arcade machines of `/cube` on the dev server: the arcade floor
 * from a doorway, one of its cabinets from where a body stands and from its
 * seat, on a desk's screen and a phone's, and a stray cabinet on another
 * floor. Chromium runs WebGPU on SwiftShader, so the frames say what the scene
 * draws, not how fast.
 *
 *   pnpm arcade:cube                      # every frame, to tmp/cube/arcade/
 *   pnpm arcade:cube --only seat,stand    # those
 *   pnpm arcade:cube --floor 34 --nth 2   # the third of another floor's
 *   pnpm arcade:cube --out <dir>          # frames there instead
 */

import path from 'node:path';

import { themeOf } from '@/cube/entities/theme';
import {
  maze,
  mazeDoored,
  planted,
  type Pose,
  type Room,
  settingOf,
  traits,
} from '@/cube/entities/world';
import { type Cabinet, equipped } from '@/cube/features/decor';
import { EYE_HEIGHT } from '@/cube/features/player';
import { centreOf, seatAt } from '@/cube/pages/cube/index.node-safe';

import { PHONE, VIEWPORT, withCubePage } from './lib/cube-page';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/arcade'),
);
const FLOOR = Number(flag('floor') ?? 10);
const NTH = Number(flag('nth') ?? 0);
const TALL = Number(flag('tall') ?? VIEWPORT.height);
const VIEW = { width: Math.round((TALL * 16) / 10), height: TALL };

/** How far before a glass a body stands to look at it, in room sides. */
const STANDS = 0.34;

const walls = mazeDoored(maze(planted.seed));
const rolled = traits(planted.seed);

/** The cabinets of floor `n` in rooms from its middle on, a room at a time. */
function* cabinetsOf(n: number): Generator<Cabinet> {
  const side = 2n ** BigInt(n - 1);
  const across = side < 30n ? side : 30n;
  for (let at = 0n; at < across * across; at += 1n) {
    const [x, y] = [(side - across) / 2n + (at % across), at / across];
    const room: Room = { n, x, y: (side - across) / 2n + y };
    const setting = settingOf(walls, rolled, room, null);
    yield* equipped(setting, themeOf(n).decor).cabinets;
  }
}

function cabinetOf(n: number, nth: number): Cabinet {
  const found = [...cabinetsOf(n).take(nth + 1)].at(nth);
  if (found === undefined) throw new Error(`Floor ${String(n)} has too few`);
  return found;
}

/** A body on its feet before `cabinet`, `off` from its glass and turned `askew`. */
function standing(cabinet: Cabinet, off: number, askew = 0): Pose {
  const { u, v, yaw, ...seat } = seatAt(
    cabinet,
    {
      ...cabinet.room,
      u: 0,
      v: 0,
      yaw: 0,
      elevation: 0,
      eyeAbove: 0,
      scale: 1,
    },
    1,
  );
  const [x, y, z] = centreOf(cabinet.glass);
  const [du, dv] = [Math.cos(yaw + askew), Math.sin(yaw + askew)];
  return {
    ...seat,
    u: x - du * off,
    v: z - dv * off,
    yaw: yaw + askew,
    eyeAbove: EYE_HEIGHT,
    elevation: Math.atan2(y - EYE_HEIGHT, off) * 0.6,
  };
}

const lone = cabinetOf(Number(flag('lone') ?? 5), 0);
const one = cabinetOf(FLOOR, NTH);
const upright = standing(one, STANDS);
const onPhone = PHONE.width / PHONE.height;

const SHOTS = {
  room: standing(one, 0.75, 0.35),
  stand: standing(one, STANDS, -0.3),
  seat: seatAt(one, upright, VIEW.width / VIEW.height),
  lone: standing(lone, 0.6, 0.4),
} satisfies Record<string, Pose>;

const asked = flag('only')?.split(',');
const isAsked = (what: string): boolean => asked?.includes(what) ?? true;
const file = (what: string): string => path.join(FRAMES, `cube-${what}.jpg`);

await withCubePage(async ({ shoot, asPhone }) => {
  await inTurn(
    Object.entries(SHOTS).filter(([what]) => isAsked(what)),
    async ([what, pose]) => shoot(file(what), pose),
  );
  if (!isAsked('phone')) return;
  await asPhone();
  await shoot(file('phone'), seatAt(one, upright, onPhone));
}, VIEW);
