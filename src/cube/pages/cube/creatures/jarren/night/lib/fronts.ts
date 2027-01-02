import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { WALL_HALF } from '@/cube/shared/lib/room-shape';
import { themeOf } from '@/cube/entities/theme';
import type { InRoom, Quad, Setting, Vec3 } from '@/cube/entities/world';
import { equipped, type Floor } from '@/cube/features/decor';

import { gapBetween, movedBy, outFromWall } from '../../../roam';
import { isAllInRoom, shortOf, type Stance, type Standing } from '../../gait';
import { KICK_ASIDE, KICK_REACH } from '../../temper';

type Thing = ReturnType<typeof equipped>['things'][number]['thing'];

/** What nobody waits before: no kick does anything to it, or it may have something to say to one. */
const LET_BE_ALL = [
  'balloon',
  'rug',
  'drain',
  'mannequin',
  'curtain',
  'window',
] as const satisfies readonly Thing[];

/** What she may be kept waiting by: a thing of a room, or no more than its wall. */
export type Keeper = Exclude<Thing, (typeof LET_BE_ALL)[number]> | 'wall';

/** Something flat that she can put a foot to: how high her ticks may go on it, and how she stands before it. */
export type Front = Standing & {
  keeper: Keeper;
  highs: readonly number[];
};

const LET_BE: ReadonlySet<Thing> = new Set(LET_BE_ALL);
const isKeeper = (thing: Thing): thing is Exclude<Keeper, 'wall'> =>
  !LET_BE.has(thing);

/** The ways a thing is come at from. */
const OUTWARDS: readonly InRoom[] = [
  { u: 1, v: 0 },
  { u: 0, v: 1 },
  { u: -1, v: 0 },
  { u: 0, v: -1 },
];

/** How high her ticks may go without one being on another, the best of them first. */
const HEIGHTS = [0.1, 0.07, 0.13, 0.04];

/** A tick's own reach over whatever it is on, and up it: all of it is to be on the same flat face. */
const REACH = [
  [0, 0],
  [-0.032, 0.012],
  [0.032, 0.012],
  [-0.032, -0.012],
  [0.032, -0.012],
] as const;

/** How far apart the places are that she is tried before, along a thing or a wall. */
const APART = 0.13;

/** A face as somebody has it who comes at it: how far along, up, and out towards them each corner is. */
type Faced = readonly Vec3[];

const facedFrom = ({ u, v }: InRoom, { corners }: Quad): Faced =>
  corners.map(
    ([east, up, south]): Vec3 => [
      south * u - east * v,
      up,
      east * u + south * v,
    ],
  );

/** The point of the floor so far along and so far out, as somebody has it who comes at it from `out`. */
const floorAt = (out: InRoom, along: number, off: number): InRoom => ({
  u: out.u * off - out.v * along,
  v: out.v * off + out.u * along,
});

/** How far out a triangle is at a place somebody comes at, null where it is not there. */
function outAt(
  [a, b, c]: readonly [Vec3, Vec3, Vec3],
  along: number,
  up: number,
): number | null {
  const whole = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  if (Math.abs(whole) < 1e-9) return null;
  const [x, y] = [along - a[0], up - a[1]];
  const s = (x * (c[1] - a[1]) - y * (c[0] - a[0])) / whole;
  const t = (y * (b[0] - a[0]) - x * (b[1] - a[1])) / whole;
  return s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6
    ? null
    : a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]);
}

/** How far out the outermost of `faces` is at a place no farther out than `least`; -Infinity where none is. */
function outermost(
  faces: readonly Faced[],
  along: number,
  up: number,
  within: number,
): number {
  let most = -Infinity;
  for (const [a, b, c, d] of faces) {
    if (!a || !b || !c || !d) continue;
    for (const triangle of [
      [a, b, c],
      [a, c, d],
    ] as const) {
      const out = outAt(triangle, along, up);
      if (out !== null && out < within) most = Math.max(most, out);
    }
  }
  return most;
}

/** How near one face has to be to another to be the same one. */
const SAME = 0.0015;

/** How far out of `faces` she would put her foot down on something flat, null where nothing is. */
function flatAt(
  faces: readonly Faced[],
  along: number,
  up: number,
  within: number,
): number | null {
  const outs = REACH.map(([over, higher]) =>
    outermost(faces, along + over, up + higher, within),
  );
  const [out = -Infinity] = outs;
  return Number.isFinite(out) &&
    outs.every((other) => Math.abs(other - out) < SAME)
    ? out
    : null;
}

/** How far out a wall is that has nothing before it there; null where anything stands or hangs. */
function bareAt(
  faces: readonly Faced[],
  along: number,
  up: number,
  line: number,
): number | null {
  const isBare = REACH.every(
    ([over, higher]) =>
      outermost(faces, along + over, up + higher, line + KICK_REACH) ===
      -Infinity,
  );
  return isBare ? line : null;
}

/** Whether any of a face is where a tick tried `along` what it is on might go. */
function isNear(face: Faced, along: number): boolean {
  const reach = 0.04;
  const [over, up] = [face.map(([on]) => on), face.map(([, high]) => high)];
  return (
    Math.min(...over) < along + reach &&
    Math.max(...over) > along - reach &&
    Math.max(...up) > Math.min(...HEIGHTS) - reach &&
    Math.min(...up) < Math.max(...HEIGHTS) + reach
  );
}

/** How she stands before a place of a face looking `out`, for her tick to land on it. */
function beforeIt(at: InRoom, out: InRoom): Stance {
  const yaw = Math.atan2(-out.v, -out.u);
  const before = outFromWall({ at, facing: out }, KICK_REACH);
  return {
    ...movedBy(before, KICK_ASIDE, yaw + Math.PI / 2),
    yaw,
    headYaw: yaw,
  };
}

/** Places from `from` to `to`, evenly and no nearer its ends than they are to each other by half. */
function placesAlong(from: number, to: number): number[] {
  const count = Math.max(1, Math.floor((to - from) / APART));
  return Array.from(
    { length: count },
    (_, nth) => from + ((nth + 0.5) * (to - from)) / count,
  );
}

const sidesOf = (corners: readonly Vec3[], axis: 0 | 2) => {
  const on = corners.map((corner) => corner[axis]);
  return { from: Math.min(...on), to: Math.max(...on) };
};

/** The places along a wall that are tried for a tick, and how far to either side of one the wall is to go on. */
const ON_WALL = Array.from({ length: 28 }, (_, nth) => 0.1 + 0.03 * nth);
const GOES_ON = 0.04;

/** Places all along the walls of a room, as they are come at: wherever one stands, and has no doorway in it. */
const wallsIn = ({ closed, doors, halves: [lefts, rights] }: Setting) =>
  OUTWARDS.flatMap((out) => {
    // A side is told of by the way it is from the middle of the room.
    const side = OUTWARDS.findIndex(({ u, v }) => u === -out.u && v === -out.v);
    if (closed[side] !== true) return [];
    const line = out.u + out.v > 0 ? WALL_HALF : WALL_HALF - 1;
    const isAscending = out.u - out.v > 0;
    const stands = (share: number): boolean => {
      const halves = share > 0.5 === isAscending ? lefts : rights;
      const isDoorway =
        doors[side] === true &&
        share > DOORWAY_CUT.from &&
        share < DOORWAY_CUT.to;
      return halves[side] === true && !isDoorway;
    };
    return ON_WALL.filter(
      (share) => stands(share - GOES_ON) && stands(share + GOES_ON),
    ).map((share) => ({ out, line, along: isAscending ? share : -share }));
  });

/**
 * Everything in a room that she could wait before and kick: each `Front` has the
 * floor to stand on that `isReached` says one gets to. The bare walls come last.
 */
export function frontsIn(
  setting: Setting,
  floor: Floor,
  isReached: (at: InRoom) => boolean,
): Front[] {
  const { quads, things } = equipped(setting, themeOf(setting.dress));
  const isOpen = (at: Stance) =>
    isAllInRoom(at) && shortOf(floor, at) === 0 && isReached(at);
  const faced = OUTWARDS.map((out) =>
    quads.map((quad) => facedFrom(out, quad)),
  );
  /** The front at a place along what is come at from the `nth` side, where that is out from `behind` to `off`. */
  const frontAt = (
    keeper: Keeper,
    nth: number,
    {
      along,
      behind,
      off,
    }: Readonly<Record<'along' | 'behind' | 'off', number>>,
  ): Front[] => {
    const out = OUTWARDS[nth];
    if (out === undefined) return [];
    const near = (faced[nth] ?? []).filter((face) => isNear(face, along));
    const ons = HEIGHTS.flatMap((up) => {
      const on =
        keeper === 'wall'
          ? bareAt(near, along, up, off)
          : flatAt(near, along, up, off + KICK_REACH);
      return on === null || on < behind - SAME ? [] : [{ up, on }];
    });
    const [best] = ons;
    if (best === undefined) return [];
    const at = floorAt(out, along, best.on);
    const stands = beforeIt(at, out);
    const highs = ons
      .filter(({ on }) => Math.abs(on - best.on) < SAME)
      .map(({ up }) => up);
    return isOpen(stands) ? [{ keeper, highs, stands }] : [];
  };
  const before = things.flatMap(({ thing, quads: own }) =>
    isKeeper(thing)
      ? OUTWARDS.flatMap((out, nth) => {
          const corners = own.flatMap((quad) => facedFrom(out, quad));
          const [over, off] = [sidesOf(corners, 0), sidesOf(corners, 2)];
          return placesAlong(over.from, over.to).flatMap((along) =>
            frontAt(thing, nth, { along, behind: off.from, off: off.to }),
          );
        })
      : [],
  );
  const bare: Front[] = [];
  for (const { out, line, along } of wallsIn(setting)) {
    const where = { along, behind: line, off: line };
    for (const front of frontAt('wall', OUTWARDS.indexOf(out), where)) {
      const isApart = bare.every(
        ({ stands }) => gapBetween(stands, front.stands) >= APART,
      );
      if (isApart) bare.push(front);
    }
  }
  return [...before, ...bare];
}
