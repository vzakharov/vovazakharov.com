import type { Ranged } from '@/kernel/shared/typings';

import type { Scaling } from '@/scene/shared/lib/plane';

import { CEILING_HEIGHT, METRE } from '@/cube/shared/lib/room-shape';
import { themeOf } from '@/cube/entities/theme';
import {
  face,
  type Quad,
  type Setting,
  STEPS,
  type Vec3,
  WALL_HALF,
  type WallMounted,
  type WithQuads,
} from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import {
  equipped,
  fittedIn,
  frontedIn,
  groundIn,
  type WithFloor,
} from '@/cube/features/decor';

import { type AtSpot, outFromWall, spotBy } from '../../../roam';
import { type Extent, offPaper, partsOf, PER_UNIT } from '../../figure';
import {
  AT_LARGE,
  FIGURE_SIZE,
  isWearable,
  WEARABLE,
  type Worn,
} from '../config/wearable';
import { type Felt, felt } from './surface';

/** What a face goes on, and the front of that, where the middle of it goes. */
type Fronting = { as: Worn; on: WallMounted };

/** How a face lies on a thing: which of its hairs lie flat against it too, those left standing round it or over the top, and how far behind the front of that it is. */
type Fit = { combed: ReadonlySet<string>; behind: number };

/** Something in a room with no face of its own, and how it would go on that: how big, and how high up its glasses are then, in room sides. One looks at it from its spot. */
export type Head = Fronting & Fit & Scaling & AtSpot & { eyesUp: number };

/** How high up the sheet its glasses are. */
export const EYES_UP = offPaper({ x: 343, y: 392 }, 0)[1];

/** What has to have something behind it for a thing to be wearing it: its brow, its eyes, the middle of its beard and its chin. The rest may stick out past the sides, as it does on a small head. */
const BACKED = [
  { x: 322, y: 335 },
  { x: 245, y: 392 },
  { x: 430, y: 393 },
  { x: 240, y: 530 },
  { x: 470, y: 510 },
  { x: 365, y: 595 },
].map((spot) => offPaper(spot, 0));

/** How far under its glasses the bottom of its beard is, on the sheet. */
const CHIN_DOWN = EYES_UP - offPaper({ x: 365, y: 636 }, 0)[1];

/** How far behind the foremost of what it lies on the rest of that may be, how far before it anything else may stick out, and how far back in a thing it goes at all, in room sides. */
const RECESSED = 0.03;
const PROUD = 0.004;
const DEEPEST = 0.09;

/** As high as it ever looks out from, and how much lower it tries next. */
const HIGHEST = 1.62 * METRE;
const LOWER = 0.06 * METRE;
const SMALLER = 0.1;
/** How far to either side of its middle it feels for anything. */
const FEELS_ASIDE = 0.12;
/** How near the floor its chin may come, in room sides. */
const CHIN_UP = 0.005;

/** How far before a thing it stands to look at it, and from how much farther it comes up to it. */
const STANDS_OFF = 0.11;
const COMES_UP = 0.09;
/** Less room than this on every side, and it does not fit there itself. */
const CRAMPED = 0.055;

/** Where along a wall it would be that, from the middle of it to its right as it looks out from there: with no door in it, and with one. */
const ALONG_WALL = {
  whole: [0, 0.13, -0.13, 0.25, -0.25],
  doored: [0.27, -0.27],
};
/** How far to either side a wall has to be there for it. */
const WALL_WIDE = 0.1;

/** What is there where a face would go: of the thing itself, and of everything. */
type Feeling = Record<'itself' | 'anything', Felt>;

/** How a face of some size, its glasses so high up, goes on a thing, and how far behind the front of that: null where it does not. */
function fitOn(
  { itself, anything }: Feeling,
  { hairs, mask }: ReturnType<typeof partsOf>,
  size: number,
  eyes: number,
): Fit | null {
  const big = PER_UNIT * size;
  const placed = ([, up, right]: Vec3) =>
    [right * big, eyes + (up - EYES_UP) * big] as const;
  const depths = BACKED.map((spot) => itself.depthAt(...placed(spot)));
  const over = ({ up, right }: Extent): number => {
    const [least, low] = placed([0, up.from, right.from]);
    const [most, top] = placed([0, up.to, right.to]);
    return anything.foremostIn(
      { from: least, to: most },
      { from: low, to: top },
    );
  };
  const behind = over(mask);
  if (behind < -PROUD || behind > DEEPEST) return null;
  if (Math.max(...depths) > behind + RECESSED) return null;
  const combed = new Set<string>();
  for (const [name, hair] of hairs) {
    const depth = over(hair) - behind;
    if (depth < -PROUD) return null;
    if (depth < RECESSED * 2) combed.add(name);
  }
  return { combed, behind };
}

/** A surface it might go on, and how big it would be there. */
type Front = WithQuads & Fronting & { sizes: Ranged };

/** What of a room there is to go on and to stand on. */
type Around = WithQuads & WithFloor;

/** The biggest it can be on a front, and as high up that as it can. */
function wornOn(
  { as, on, sizes: { from, to }, quads: own }: Front,
  { lines }: Creature,
  { quads, floor }: Around,
): Head | null {
  const spot = spotBy(on, {
    standsOff: STANDS_OFF,
    sidles: COMES_UP,
    veers: Math.PI,
  });
  const room = Math.min(floor.clearAt(spot.at), floor.clearAt(spot.via));
  if (room < CRAMPED) return null;
  const parts = partsOf(lines);
  const feeling = {
    itself: felt(own, on, FEELS_ASIDE),
    anything: felt(quads, on, FEELS_ASIDE),
  };
  for (let size = from; size > to - 1e-9; size -= SMALLER) {
    const chin = CHIN_UP + CHIN_DOWN * PER_UNIT * size;
    for (let eyes = HIGHEST; eyes > chin; eyes -= LOWER) {
      const fit = fitOn(feeling, parts, size, eyes);
      if (fit === null) continue;
      const { combed, behind } = fit;
      const front = { ...on, at: outFromWall(on, -behind) };
      return { as, on: front, eyesUp: eyes, scale: size, combed, behind, spot };
    }
  }
  return null;
}

/** The fronts of whatever a room is furnished with that it would go on. */
function thingsIn(setting: Setting): Front[] {
  if (setting.isRestroom) return [];
  const { decor } = themeOf(setting.room.n);
  return frontedIn(setting, decor).flatMap(({ thing, front, quads }) =>
    isWearable(thing)
      ? [{ as: thing, on: front, sizes: WEARABLE[thing], quads }]
      : [],
  );
}

/** The shut doors of a restroom's stalls. */
const stallsIn = (setting: Setting, { quads }: WithQuads): Front[] =>
  (fittedIn(setting)?.stalls ?? [])
    .filter(({ angle }) => angle === 0)
    .map((on) => ({ as: 'stall', on, sizes: AT_LARGE, quads }));

/** What of the walls there is to feel: each by itself, from floor to ceiling. */
const wallQuads = ({ room, closed }: Setting): Quad[] =>
  STEPS.flatMap(([east, south], side) => {
    if (closed[side] !== true) return [];
    const [u, v] = [
      0.5 + east * (0.5 - WALL_HALF),
      0.5 + south * (0.5 - WALL_HALF),
    ];
    return [
      face(
        [u + south / 2, 0, v - east / 2],
        [-south, 0, east],
        [0, CEILING_HEIGHT, 0],
        room,
        'wall',
      ),
    ];
  });

/** Places along the walls a room has. */
const wallsIn = (
  { closed, doors, halves: [lefts, rights] }: Setting,
  { quads }: WithQuads,
): Front[] =>
  STEPS.flatMap(([east, south], side) => {
    if (closed[side] !== true) return [];
    const middle: WallMounted = {
      at: {
        u: 0.5 + east * (0.5 - WALL_HALF),
        v: 0.5 + south * (0.5 - WALL_HALF),
      },
      facing: { u: -east, v: -south },
    };
    // Its right, as it looks out from a wall, is the left of whoever looks at that.
    return ALONG_WALL[doors[side] === true ? 'doored' : 'whole']
      .filter(
        (aside) =>
          (aside < -WALL_WIDE || lefts[side] === true) &&
          (aside > WALL_WIDE || rights[side] === true),
      )
      .map((aside) => ({
        as: 'wall',
        on: { ...middle, at: outFromWall(middle, 0, aside) },
        sizes: AT_LARGE,
        quads,
      }));
  });

/** Everything in a room `creature` could be, whatever stands or hangs there before the bare walls, each where it fits. */
export function headsIn(setting: Setting, creature: Creature): Head[] {
  const walls = { quads: wallQuads(setting) };
  const { quads: stands } = equipped(setting, themeOf(setting.room.n));
  const around = {
    quads: [...stands, ...walls.quads],
    floor: groundIn(setting, FIGURE_SIZE),
  };
  const fitting = (fronts: readonly Front[]): Head[] =>
    fronts.flatMap((front) => wornOn(front, creature, around) ?? []);
  const things = fitting([...thingsIn(setting), ...stallsIn(setting, around)]);
  return things.length > 0 ? things : fitting(wallsIn(setting, walls));
}
