import { mulberry32 } from '@/kernel/shared/lib/mulberry32';

import { memo } from '@/dice/shared/lib/memo';

import { type Cell, isSameCell } from '../../room';
import {
  type Along,
  type Arm,
  armKey,
  armLength,
  type Arms,
  drawnBelow,
  meetingAt,
  slotDraws,
} from './maze-arms';
import type { Dice } from './maze-dice';
import { BEYOND, cellBy, STEPS_ROUND } from './maze-owners';
import {
  assertWall,
  farRoom,
  inDrawnOrder,
  insideWalls,
  isOneRegion,
  isSameMazeWall,
  type Region,
  type Regions,
  regionSeed,
  roomOfWall,
  sideOfWall,
  spotIn,
  spotsApart,
  type Wall,
  wallBetween,
  wallSpotIn,
} from './maze-regions';

/**
 * What stands between two neighbouring rooms: the maze's own `passage` or
 * `wall`, or a doorway cut into a wall — a `door`, closed until opened, or a
 * `gap`, a missing wall nobody can tell from a passage.
 */
export const WALL_KINDS = ['wall', 'passage', 'door', 'gap'] as const;
export type WallKind = (typeof WALL_KINDS)[number];

/** Whether a body walks and an eye sees through a wall of `kind` as it stands. */
export const isPassable = (kind: WallKind): boolean =>
  kind === 'passage' || kind === 'gap';

/**
 * How a floor's doorways are placed. `threshold` and `doorShare` come from the
 * doors analysis on the cube board (stickies `doors-threshold` and
 * `doors-roll`).
 */
export const DOORWAYS = {
  /**
   * The fewest steps through native passages between a wall's two rooms for
   * it to hold a doorway: ~50 doors and ~15 gaps an hour for an explorer
   * (`doorways-hour.test.ts`). A count of rooms, not a share of the floor,
   * so deep doorways stay as findable as shallow ones. Walk rounds are odd,
   * so 10 acts as 11.
   */
  threshold: 10,
  /** The odds that a doorway is a door; the rest are gaps. */
  doorShare: 0.75,
  /** How many doorways a region has inside for each of its rooms, and a floor that is one region. */
  perRoom: { region: 0.086, whole: 0.076 },
  /**
   * How many places along an arm are tried for its one doorway: a border has
   * nowhere to cut one only where it is short and all of it by the gate.
   */
  tried: 16n,
} as const;

/** What sets a region's doorways' draws apart from its corridors'. */
const DOORS_APART = 0x5b_d1_e9_95;

/** Something cut into a wall by a doorway's own roll. */
type Cut = { kind: 'door' | 'gap' };
/** An arm's one doorway. */
type ArmDoorway = Cut & Along & { wall: Wall };

const cutBy = (roll: number): Cut['kind'] =>
  roll < DOORWAYS.doorShare ? 'door' : 'gap';

/**
 * Whether the two rooms of `wall` are fewer than the threshold's steps apart by
 * the walls that are open: a breadth-first search that never reads a doorway.
 */
function isNear(wall: number, isOpen: (wall: number) => boolean): boolean {
  const from = roomOfWall(wall);
  const to = from + BEYOND[sideOfWall(wall)];
  const seen = new Set([from]);
  let ring = [from];
  for (let steps = 1; steps < DOORWAYS.threshold; steps += 1) {
    const next: number[] = [];
    for (const spot of ring) {
      for (const step of STEPS_ROUND) {
        const beside = spot + step;
        if (seen.has(beside) || !isOpen(wallBetween(spot, beside))) continue;
        seen.add(beside);
        next.push(beside);
      }
    }
    if (seen.has(to)) return true;
    ring = next;
  }
  return false;
}

/** What tells the kind of any wall of any floor. */
export type Cutter = {
  /** What the maze and its doorways alone cut `wall` as. */
  cutKind: (n: number, wall: Wall) => WallKind;
};

export type Doorways = Cutter & {
  /** How far down an arm its doorway is, but where that place has no wall for it. */
  doorwayAlong: (arm: Arm) => bigint;
  /** The one doorway of an arm: null where none of the places tried has a wall far enough round. */
  doorwayOf: (arm: Arm) => ArmDoorway | null;
  /** The doorways inside the region of `cell`, by their walls' `wallSpot`. */
  doorwaysIn: (n: number, cell: Cell) => ReadonlyMap<number, Cut['kind']>;
  /** The walls with a gate or a doorway in them between the regions of two cells. */
  openingsBetween: (n: number, a: Cell, b: Cell) => Wall[];
};

export function doorways(
  rolled: Dice['bent'],
  { ownerOf, regionOf }: Regions,
  { gateAt, borderAt, isPassage, isPassageBy }: Arms,
): Doorways {
  const onArms = memo<ArmDoorway | null>();
  const inside = memo<ReadonlyMap<number, Cut['kind']>>(2 ** 10);

  /** Whether the corridors take `wall`, a border's, round in few steps. */
  function isRoundBorder(n: number, wall: Wall): boolean {
    const region = regionOf(n, ownerOf(n, wall));
    return isNear(wallSpotIn(region, wall), (at) => isPassageBy(region, at));
  }

  /** What an arm's doorway is rolled from: the place first tried, which wall there, and door or gap. */
  function rolledOn(arm: Arm) {
    const random = slotDraws(rolled, arm, 'doorway');
    const from = drawnBelow(random, armLength(arm));
    return { from, order: random(), kind: cutBy(random()) };
  }

  /** The places are tried from the rolled one on, round the arm's end to its start. */
  const doorwayOf = (arm: Arm): ArmDoorway | null =>
    onArms(armKey(arm), () => {
      const { from, order, kind } = rolledOn(arm);
      const length = armLength(arm);
      for (let k = 0n; k < length && k < DOORWAYS.tried; k += 1n) {
        const along = (from + k) % length;
        const walls = borderAt(arm, along);
        const gate = gateAt(arm, along);
        const first = Math.floor(order * walls.length);
        const wall = [...walls.slice(first), ...walls.slice(0, first)].find(
          (at) => !isSameMazeWall(gate, at) && !isRoundBorder(arm.n, at),
        );
        if (wall !== undefined) return { along, wall, kind };
      }
      return null;
    });

  /**
   * The doorway between the regions of two cells, if the arm they meet on has
   * its one there. An arm is looked along only where the place is among those it
   * tries: its others may be any distance off.
   */
  function doorwayBetween(n: number, a: Cell, b: Cell): ArmDoorway | null {
    const meeting = meetingAt(n, a, b);
    if (meeting === null) return null;
    const { arm, along } = meeting;
    const length = armLength(arm);
    const nth = (along - rolledOn(arm).from + length) % length;
    if (nth >= DOORWAYS.tried) return null;
    const doorway = doorwayOf(arm);
    return doorway?.along === along ? doorway : null;
  }

  /** Where doorways are cut on a region's borders, as spots of its count. */
  const onBorders = (cell: Cell, region: Region): number[] =>
    Array.from(region.borders.keys(), (to) =>
      doorwayBetween(region.plot.n, cell, cellBy(region.plot.at, to)),
    ).flatMap((doorway) =>
      doorway === null ? [] : [spotIn(region, doorway.wall)],
    );

  const doorwaysIn: Doorways['doorwaysIn'] = (n, cell) =>
    inside(`${n}/${cell.x}/${cell.y}`, () => {
      const region = regionOf(n, cell);
      const { passages, rooms } = region;
      const random = mulberry32(regionSeed(rolled, n, cell) ^ DOORS_APART);
      const shut = insideWalls(region).filter((wall) => !passages.has(wall));
      const tried = inDrawnOrder(shut, random);
      const { perRoom } = DOORWAYS;
      const share = isOneRegion(n) ? perRoom.whole : perRoom.region;
      let wanted = Math.floor(share * rooms.length + random());
      const placed = onBorders(cell, region);
      const cut = new Map<number, Cut['kind']>();
      for (const wall of tried) {
        if (wanted === 0) break;
        const kind = cutBy(random());
        // The one way between two rooms of a region is inside it.
        if (
          placed.some((other) => spotsApart(other, roomOfWall(wall)) < 2) ||
          isNear(wall, (at) => passages.has(at))
        ) {
          continue;
        }
        placed.push(roomOfWall(wall));
        cut.set(wall, kind);
        wanted -= 1;
      }
      return cut;
    });

  function cutKind(n: number, wall: Wall): WallKind {
    assertWall(n, wall);
    if (isPassage(n, wall)) return 'passage';
    const [near, far] = [ownerOf(n, wall), ownerOf(n, farRoom(wall))];
    if (isSameCell(near, far)) {
      const spot = wallSpotIn(regionOf(n, near), wall);
      return doorwaysIn(n, near).get(spot) ?? 'wall';
    }
    const doorway = doorwayBetween(n, near, far);
    return doorway !== null && isSameMazeWall(doorway.wall, wall)
      ? doorway.kind
      : 'wall';
  }

  const doorwayAlong = (arm: Arm): bigint => rolledOn(arm).from;

  const openingsBetween: Doorways['openingsBetween'] = (n, a, b) => {
    const meeting = meetingAt(n, a, b);
    if (meeting === null) return [];
    return [
      gateAt(meeting.arm, meeting.along),
      doorwayBetween(n, a, b)?.wall ?? null,
    ].filter((wall) => wall !== null);
  };

  return { doorwayAlong, doorwayOf, doorwaysIn, openingsBetween, cutKind };
}
