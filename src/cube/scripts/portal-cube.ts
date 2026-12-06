/**
 * Shoots a portal door of `/cube` at eye level, on the dev server: shut,
 * open on the rooms it leads to, open a minute on, when it leads elsewhere,
 * and from the far side, just through it and looking back; then a portal of
 * the floor shut for maintenance, in the first minute that shuts one: closed,
 * looking like any door, then opened on its plaque from both sides and a
 * second on. The door is the floor's first portal open at the minute shot.
 * Chromium
 * runs WebGPU on SwiftShader, so the frames say what the scene draws, not how
 * fast.
 *
 *   pnpm portal:cube                 # frames to tmp/cube/portal/
 *   pnpm portal:cube --out <dir>     # frames there instead
 *   pnpm portal:cube --floor 7       # that floor's portal instead
 */

import path from 'node:path';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import {
  carried,
  type DoorWall,
  type Facing,
  farSideOf,
  isSameWall,
  maintenanceOf,
  maze,
  planted,
  portalsOf,
  type Pose,
  roomBeyond,
} from '@/cube/entities/world';
import { EYE_HEIGHT } from '@/cube/features/player';

import { withCubePage } from './lib/cube-page';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/portal'),
);

const FLOOR = Number(flag('floor') ?? '6');

/** How many minutes on a portal is watched for leading elsewhere. */
const SEARCH = 60;

/** How far off the doorway's middle the eye stands, in room sides. */
const ASIDE = 0.08;

/** How far back from the door the eye stands, in room sides. */
const BACK = 0.3;

/** How far before the wall's line the eye stands in the doorway, in room sides. */
const THRESHOLD = 0.001;

/** How far past the far door the body stands once through, in room sides. */
const THROUGH = 0.25;

/** How far either side of the wall's line the leaf is shot from, in room sides. */
const LEAF_STEP = 0.15;

/** How far right of straight back the eye turns once past, to face the leaf, in radians. */
const LEAF_TURN = 0.6;

const MINUTE = 60_000;

/** The instant the frames are shot at: the start of a minute of the shared clock. */
const AT = 29_000_000 * MINUTE;

/** A leaf swung as far as a door opens. */
const LEAF_OPEN = Math.PI / 2;

const named = (what: string) => path.join(FRAMES, `${what}.png`);

/** Floor `n`'s portals, each faced from its west or north side. */
const portalWays = (n: number): Facing[] =>
  portalsOf(maze(planted.seed), n).map(
    ({ wall }): Facing => ({ ...wall, toward: 1 }),
  );

/** The first portal of floor `n` that is open at `AT`. */
function openOn(n: number): Facing {
  const found = portalWays(n).find((way) => maintenanceOf(way, AT) === null);
  if (found === undefined) {
    throw new Error(`Floor ${String(n)} has no portal open at ${String(AT)}`);
  }
  return found;
}

/**
 * The first portal of floor `n` shut in the first minute from `AT` that
 * shuts one, with the start of that minute.
 */
function shutOn(n: number): { way: Facing; at: number } {
  for (let minute = 0; minute <= SEARCH; minute += 1) {
    const at = AT + minute * MINUTE;
    const way = portalWays(n).find((it) => maintenanceOf(it, at) !== null);
    if (way !== undefined) return { way, at };
  }
  throw new Error(
    `Floor ${String(n)} has no portal shut all through the search`,
  );
}

/**
 * An eye `back` before `door`'s wall line on its west or north side, level
 * with its doorway, looking through it.
 */
function before({ n, x, y, isEast }: DoorWall, back: number): Pose {
  const aside = DOORWAY_CUT.middle - ASIDE;
  return {
    n,
    x,
    y,
    u: isEast ? 1 - back : aside,
    v: isEast ? aside : 1 - back,
    eyeAbove: EYE_HEIGHT,
    scale: 1,
    yaw: isEast ? 0 : Math.PI / 2,
    elevation: -0.05,
  };
}

/** The first minute after `AT` in which `way` leads somewhere else. */
function nextTurn(way: Facing, far: Facing): number {
  for (let minute = 1; minute <= SEARCH; minute += 1) {
    const then = farSideOf(way, AT + minute * MINUTE);
    if (then !== null && !isSameWall(then, far)) return AT + minute * MINUTE;
  }
  throw new Error('The portal leads to one place all through the search');
}

await withCubePage(async ({ shoot, setClock }) => {
  const way = openOn(FLOOR);
  const far = farSideOf(way, AT);
  if (far === null) throw new Error('The portal found leads nowhere');
  const at = before(way, BACK);
  const open = { door: { ...way, angle: LEAF_OPEN } };
  await setClock(AT);
  await shoot(named('shut'), at);
  await shoot(named('open'), at, open);
  // The last frame before the crossing: nearer the wall's line than the near plane.
  await shoot(
    named('threshold'),
    { ...before(way, THRESHOLD), yaw: at.yaw + 0.5 },
    open,
  );
  await setClock(nextTurn(way, far));
  await shoot(named('open-next-minute'), at, open);
  await setClock(AT);
  // The body `THROUGH` past the near wall's line, as the crossing carries it.
  const through = carried(
    { ...before(way, 1 - THROUGH), ...roomBeyond(way) },
    way,
    far,
  );
  const behind = { door: { ...far, angle: LEAF_OPEN } };
  await shoot(named('arrived'), through, behind);
  await shoot(
    named('arrived-looking-back'),
    { ...through, yaw: through.yaw + Math.PI },
    behind,
  );
  // One leaf from its two sides, a step either side of the threshold.
  await shoot(named('leaf-before'), before(way, LEAF_STEP), open);
  const past = carried(
    { ...before(way, 1 - LEAF_STEP), ...roomBeyond(way) },
    way,
    far,
  );
  await shoot(
    named('leaf-past-looking-back'),
    { ...past, yaw: past.yaw + Math.PI + LEAF_TURN },
    behind,
  );
  const { way: shut, at: shutAt } = shutOn(FLOOR);
  const facingShut = before(shut, BACK);
  // The plaque hangs inside the shut leaf, so only a door opened shows it.
  const openShut = { door: { ...shut, angle: LEAF_OPEN } };
  await setClock(shutAt);
  await shoot(named('plaque-shut'), facingShut);
  await shoot(named('plaque'), facingShut, openShut);
  await shoot(
    named('plaque-far-face'),
    {
      ...before(shut, 1 - BACK),
      ...roomBeyond(shut),
      yaw: facingShut.yaw + Math.PI,
    },
    { door: { ...shut, toward: -1, angle: LEAF_OPEN } },
  );
  await setClock(shutAt + 1000);
  await shoot(named('plaque-a-second-on'), facingShut, openShut);
});
