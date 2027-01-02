import { pick } from '@/kernel/shared/lib/collections';

import { memo } from '@/dice/shared/lib/memo';

import { type Arm, CELL_SIDE, cellsAt, type Edge } from '../../floor';
import type { RolledMaze } from '../../maze';
import { METRO_FLOOR } from '../../metro';
import { type Cell, type Room, roomKey } from '../../room';
import {
  alongOf,
  OPENINGS,
  roomBeyond,
  wayAcross,
  wayWithin,
} from '../../wall';
import { type Passing, passingBy, roomBefore, sidesBetween } from './passing';
import { NEAR_WALK, roundMetro, shortest } from './round-metro';

/**
 * The quadrants of a block of cells in ring order, each by its half east and
 * half south, and the arm of the block's cross between it and the next.
 */
const RING = [
  { half: [0n, 0n], arm: 'north' },
  { half: [1n, 0n], arm: 'east' },
  { half: [1n, 1n], arm: 'south' },
  { half: [0n, 1n], arm: 'west' },
] as const satisfies ReadonlyArray<{
  half: readonly [bigint, bigint];
  arm: Edge;
}>;

/** How a walk leaves one quadrant for the next around the ring: clockwise or back. */
const TURNS = [1, -1] as const;

const quadrantOf = ({ x, y }: Cell, level: number): number => {
  const bit = BigInt(level - 1);
  const [east, south] = [(x >> bit) & 1n, (y >> bit) & 1n];
  return RING.findIndex(({ half }) => half[0] === east && half[1] === south);
};

/** The least block level at which one block holds both `a` and `b`. */
function levelHolding(a: Cell, b: Cell): number {
  let level = 0;
  let apart = (a.x ^ b.x) | (a.y ^ b.y);
  while (apart > 0n) {
    apart >>= 1n;
    level += 1;
  }
  return level;
}

/**
 * A room a walk comes to, by the cell whose region it is in. One far off is
 * known by its cell alone until it is walked to, for telling takes laying the
 * floor there: `about` is where it is thought to be, `room` lays and tells.
 */
type Place = { region: Cell; about: Cell; room: () => Cell };

const knownPlace = (region: Cell, room: Cell): Place => ({
  region,
  about: room,
  room: () => room,
});

/** An opening gone through: the places before it and beyond. */
type Crossing = { before: Place; beyond: Place; passing: () => Passing };

/** How many cells off an opening is weighed by its very room, and a doorway at all. */
const CLOSE = 8;

/** How many cells apart two are, along whichever axis it is more. */
const cellsApart = (a: Cell, b: Cell): number =>
  Math.max(Math.abs(Number(a.x - b.x)), Math.abs(Number(a.y - b.y)));

/** Where a room of `cell` is thought to be, `from` being where one of another is. */
const guessed = ({ region: near, about }: Place, cell: Cell): Cell => ({
  x: about.x + (cell.x - near.x) * BigInt(CELL_SIDE),
  y: about.y + (cell.y - near.y) * BigInt(CELL_SIDE),
});

/**
 * The openings of `arm` a walk from `from` to `to` may take, `isOnward` where it
 * goes from the arm's first side to its second. A doorway neither is close to
 * is left out: the gate of an arm so long is as good.
 */
function crossingsOf(
  rolled: RolledMaze,
  arm: Arm,
  isOnward: boolean,
  from: Place,
  to: Place,
): Crossing[] {
  return OPENINGS.flatMap((opening): Crossing[] => {
    const along = alongOf(rolled, arm, opening);
    if (along === null) return [];
    const [first, second] = cellsAt(arm, along);
    const found = () => wayAcross(rolled, arm, opening, isOnward);
    if (
      Math.min(cellsApart(first, from.region), cellsApart(first, to.region)) <=
      CLOSE
    ) {
      const way = found();
      if (way === null) return [];
      const passing = passingBy(way);
      return [
        {
          before: knownPlace(way.cells[0], roomBefore(passing)),
          beyond: knownPlace(way.cells[1], roomBeyond(passing)),
          passing: () => passing,
        },
      ];
    }
    if (opening === 'doorway') return [];
    const passing = (): Passing => {
      const way = found();
      if (way === null) throw new Error(`No gate at ${along} of an arm`);
      return passingBy(way);
    };
    const [out, into] = isOnward ? [first, second] : [second, first];
    return [
      {
        before: {
          region: out,
          about: guessed(from, out),
          room: () => roomBefore(passing()),
        },
        beyond: {
          region: into,
          about: guessed(from, into),
          room: () => roomBeyond(passing()),
        },
        passing,
      },
    ];
  });
}

/** Crossings in turn, and the room sides between them as the crow walks. */
type Crossed = { crossings: Crossing[]; crowed: number };

type Chain = Crossed & { at: Place };

/**
 * The crossings of a block's cross that take a walk from `from` to `to`,
 * places in different quadrants of it: round the ring either way, through
 * either opening of each arm, whichever is the shortest as the crow walks.
 */
function crossed(
  rolled: RolledMaze,
  n: number,
  from: Place,
  to: Place,
  level: number,
): Crossed {
  const { x, y } = from.region;
  const block = {
    n,
    level: level - 1,
    x: x >> BigInt(level),
    y: y >> BigInt(level),
  };
  const [start, goal] = [
    quadrantOf(from.region, level),
    quadrantOf(to.region, level),
  ];
  let best: Chain | null = null;
  for (const turn of TURNS) {
    let chains: Chain[] = [{ crossings: [], crowed: 0, at: from }];
    for (let at = start; at !== goal; at = (at + turn + 4) % 4) {
      const edge = RING[turn === 1 ? at : (at + 3) % 4]?.arm ?? 'north';
      // Clockwise crosses the north arm going east and the east arm going south.
      const isOnward = (edge === 'north' || edge === 'east') === (turn === 1);
      const arm = { ...block, arm: edge };
      const ways = crossingsOf(rolled, arm, isOnward, from, to);
      chains = chains.flatMap((chain) =>
        ways.map((crossing) => ({
          crossings: [...chain.crossings, crossing],
          crowed:
            chain.crowed + sidesBetween(chain.at.about, crossing.before.about),
          at: crossing.beyond,
        })),
      );
    }
    for (const chain of chains) {
      const crowed = chain.crowed + sidesBetween(chain.at.about, to.about);
      if (best === null || crowed < best.crowed) best = { ...chain, crowed };
    }
  }
  // Three of a cross's four arms hold a gate, so one way round is open.
  if (best === null) throw new Error(`No way across a block of level ${level}`);
  return best;
}

function* walk(
  rolled: RolledMaze,
  n: number,
  from: Place,
  to: Place,
): Generator<Passing, void> {
  const level = levelHolding(from.region, to.region);
  if (level === 0) {
    yield* wayWithin(rolled, n, from.room(), to.room()).map((way) =>
      passingBy(way),
    );
    return;
  }
  let at = from;
  for (const crossing of crossed(rolled, n, from, to, level).crossings) {
    yield* walk(rolled, n, at, crossing.before);
    yield crossing.passing();
    at = crossing.beyond;
  }
  yield* walk(rolled, n, at, to);
}

const placeIn = (rolled: RolledMaze, n: number, { x, y }: Cell): Place =>
  knownPlace(rolled.ownerOf(n, { x, y }), { x, y });

/**
 * The walk from `from` to `to`, two rooms of floor `n`, wall by wall. A floor
 * is regions in blocks within blocks, each block cut in four by a cross with an
 * opening or two an arm, so a way between any two rooms is read off the blocks
 * holding both: nothing wider than a region is searched, and a walk across floor
 * 66 begins as fast as one across floor 12. Drawn lazily, so a reader that stops
 * early pays for what it read. It is a good way, not always the shortest.
 */
export function* route(
  rolled: RolledMaze,
  n: number,
  from: Cell,
  to: Cell,
): Generator<Passing, void> {
  const all = walk(rolled, n, placeIn(rolled, n, from), placeIn(rolled, n, to));
  if (n !== METRO_FLOOR) {
    yield* all;
    return;
  }
  // The blocks know nothing of the tunnels, by which two rooms may be near.
  const here = { n, ...pick(from, 'x', 'y') };
  const near = shortest(rolled, here, to, NEAR_WALK);
  yield* near ?? roundMetro(rolled, here, all);
}

/** Rooms walked for each room of distance, on average: a floor's walls make a walk wind. */
const WINDS = 1.9;

/**
 * How many rooms the walk from `from` to `to` is likely to take, by the one
 * cross that parts them: rooms either side of a long border are as far apart as
 * its nearest opening, which on a deep floor may be out of all reach.
 */
export function likelyRooms(
  rolled: RolledMaze,
  n: number,
  from: Cell,
  to: Cell,
): number {
  const [here, there] = [placeIn(rolled, n, from), placeIn(rolled, n, to)];
  const level = levelHolding(here.region, there.region);
  if (level === 0) return wayWithin(rolled, n, from, to).length;
  return WINDS * crossed(rolled, n, here, there, level).crowed;
}

/** The first steps of a walk, and whether they are `whole`, all there are. */
export type Stretch = { steps: Passing[]; whole: boolean };

/** The first `most` of `steps`. */
export function firstOf(steps: Iterable<Passing>, most: number): Stretch {
  const taken: Passing[] = [];
  for (const step of steps) {
    if (taken.length === most) return { steps: taken, whole: false };
    taken.push(step);
  }
  return { steps: taken, whole: true };
}

/** Walks counted, by their maze, ends and `most`: while a being and its quarry stand still, every look asks for the same one. */
const walksCounted = memo<number>();

/**
 * How many rooms the walk from `from` to `to` takes; `Infinity` for more than
 * `most`, which is found out at the first cross too far from its openings.
 */
export const roomsTo = (
  rolled: RolledMaze,
  from: Room,
  to: Cell,
  most: number,
): number =>
  walksCounted(
    [rolled.number, roomKey(from), to.x, to.y, most].join('/'),
    () => {
      const { n } = from;
      if (n !== METRO_FLOOR) {
        const [here, there] = [
          placeIn(rolled, n, from),
          placeIn(rolled, n, to),
        ];
        return walkedTo(rolled, n, here, there, most);
      }
      if (most <= NEAR_WALK)
        return shortest(rolled, from, to, most)?.length ?? Infinity;
      if (sidesBetween(from, to) > most) return Infinity;
      const { steps, whole } = firstOf(route(rolled, n, from, to), most);
      return whole ? steps.length : Infinity;
    },
  );

function walkedTo(
  rolled: RolledMaze,
  n: number,
  from: Place,
  to: Place,
  most: number,
): number {
  const level = levelHolding(from.region, to.region);
  if (level === 0) {
    const { length } = wayWithin(rolled, n, from.room(), to.room());
    return length > most ? Infinity : length;
  }
  const { crossings, crowed } = crossed(rolled, n, from, to, level);
  let rooms = crossings.length;
  // What the walls inside the quadrants may still add to the crow's walk.
  let spare = most - crowed - rooms;
  if (spare < 0) return Infinity;
  let at = from;
  for (const [leg, next] of [
    ...crossings.map(({ before }) => before),
    to,
  ].entries()) {
    const crow = sidesBetween(at.about, next.about);
    const walked = walkedTo(rolled, n, at, next, crow + spare);
    if (walked === Infinity) return Infinity;
    rooms += walked;
    spare -= walked - crow;
    at = crossings[leg]?.beyond ?? at;
  }
  return rooms;
}
