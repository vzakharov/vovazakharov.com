import {
  type Cell,
  type Edge,
  type Facing,
  fromOtherSide,
  type Opened,
  openingsOf,
  type RolledMaze,
  type Room,
  roomBeyond,
} from '@/cube/entities/world';

/** A step through a wall into the room beyond it, `hasLeaf` where a leaf opens on the way. */
export type Passing = Facing & { hasLeaf: boolean };

/**
 * The quadrants of a block in ring order, each by its half east and half
 * south, and the arm of the block's cross between it and the next.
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

/** Room sides between two rooms, east and south added up. */
export const between = (a: Cell, b: Cell): number =>
  Math.abs(Number(a.x - b.x)) + Math.abs(Number(a.y - b.y));

/** `opened`, on `arm`, gone through by a walk going round the ring by `turn`. */
function through(
  n: number,
  { across, x, y, kind }: Opened,
  arm: Edge,
  turn: 1 | -1,
): Passing {
  // Clockwise crosses the north arm going east and the east arm going south.
  const onward = arm === 'north' || arm === 'east' ? 1 : -1;
  return {
    n,
    x,
    y,
    isEast: across === 'east',
    toward: onward === turn ? 1 : -1,
    hasLeaf: kind === 'door',
  };
}

/** The room `passing` is gone through from. */
export const roomBefore = (passing: Facing): Room =>
  roomBeyond(fromOtherSide(passing));

/** Crossings in turn, and the room sides between them as the crow walks. */
type Crossed = { passings: Passing[]; crowed: number };

type Chain = Crossed & { at: Cell };

/**
 * The crossings of a block's cross that take a walk from `from` to `to`,
 * rooms in different quadrants of it: round the ring either way, through
 * either opening of each arm, whichever is the shortest as the crow walks.
 */
function crossings(
  rolled: RolledMaze,
  n: number,
  from: Cell,
  to: Cell,
  level: number,
): Crossed {
  const deep = BigInt(level);
  const block = { n, level, x: from.x >> deep, y: from.y >> deep };
  const [start, goal] = [quadrantOf(from, level), quadrantOf(to, level)];
  let best: Chain | null = null;
  for (const turn of TURNS) {
    let chains: Chain[] = [{ passings: [], crowed: 0, at: from }];
    for (let at = start; at !== goal; at = (at + turn + 4) % 4) {
      const arm = RING[turn === 1 ? at : (at + 3) % 4]?.arm ?? 'north';
      const openings = openingsOf(rolled, { ...block, arm });
      chains = chains.flatMap((chain) =>
        openings.map((opened) => {
          const passing = through(n, opened, arm, turn);
          return {
            passings: [...chain.passings, passing],
            crowed: chain.crowed + between(chain.at, roomBefore(passing)),
            at: roomBeyond(passing),
          };
        }),
      );
    }
    for (const chain of chains) {
      const crowed = chain.crowed + between(chain.at, to);
      if (best === null || crowed < best.crowed) best = { ...chain, crowed };
    }
  }
  // Three of a cross's four arms hold a passage, so one way round is open.
  if (best === null) throw new Error(`No way across a block of level ${level}`);
  return best;
}

/**
 * The walk from `from` to `to`, two rooms of floor `n`, wall by wall. A floor
 * is blocks within blocks, each cut in four by a cross with an opening or two
 * an arm, so a way between any two rooms is read off the blocks holding both:
 * nothing is searched, and a walk across floor 66 begins as fast as one
 * across floor 12. Drawn lazily, so a reader that stops early pays for what
 * it read. It is a good way, not always the shortest.
 */
export function* route(
  rolled: RolledMaze,
  n: number,
  from: Cell,
  to: Cell,
): Generator<Passing, void> {
  const level = levelHolding(from, to);
  if (level === 0) return;
  let at = from;
  for (const passing of crossings(rolled, n, from, to, level).passings) {
    yield* route(rolled, n, at, roomBefore(passing));
    yield passing;
    at = roomBeyond(passing);
  }
  yield* route(rolled, n, at, to);
}

/** Rooms walked for each room of distance, on average: a floor's walls make a walk wind. */
const WINDS = 2.3;

/**
 * How many rooms the walk from `from` to `to` is likely to take, by the one
 * cross that parts them: rooms either side of a long wall are as far apart as
 * its nearest opening, which on a deep floor may be out of all reach.
 */
export function likelyRooms(
  rolled: RolledMaze,
  n: number,
  from: Cell,
  to: Cell,
): number {
  const level = levelHolding(from, to);
  return level === 0 ? 0 : WINDS * crossings(rolled, n, from, to, level).crowed;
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

/**
 * How many rooms the walk from `from` to `to` takes; `Infinity` for more than
 * `most`, which is found out at the first cross too far from its openings.
 */
export function roomsTo(
  rolled: RolledMaze,
  from: Room,
  to: Cell,
  most: number,
): number {
  const { n } = from;
  const level = levelHolding(from, to);
  if (level === 0) return 0;
  const { passings, crowed } = crossings(rolled, n, from, to, level);
  let rooms = passings.length;
  // What the walls inside the quadrants may still add to the crow's walk.
  let spare = most - crowed - rooms;
  if (spare < 0) return Infinity;
  let at = from;
  const befores = passings.map((passing) => roomBefore(passing));
  for (const [leg, next] of [...befores, { ...to, n }].entries()) {
    const crow = between(at, next);
    const walked = roomsTo(rolled, at, next, crow + spare);
    if (walked === Infinity) return Infinity;
    rooms += walked;
    spare -= walked - crow;
    const passing = passings[leg];
    if (passing !== undefined) at = roomBeyond(passing);
  }
  return rooms;
}
