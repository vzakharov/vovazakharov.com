import type { World } from './hole';
import { maze } from './maze';
import { type Cell, type Room, roomKey } from './room';
import { ringsFrom } from './rooms';
import { seals } from './seals';
import { mazeWalls, type Walls } from './walls';

const BYTE_BITS = 8;

/** Exactly `count` random bits as a non-negative integer. */
function bits(random: (bytes: Uint8Array) => void, count: number): bigint {
  const bytes = new Uint8Array(Math.ceil(count / BYTE_BITS));
  random(bytes);
  const all = bytes.reduce(
    (acc, byte) => (acc << BigInt(BYTE_BITS)) | BigInt(byte),
    0n,
  );
  return all & ((1n << BigInt(count)) - 1n);
}

const SEED_BITS = 64;

/** The maze a new world starts with, until another is picked. */
const FIRST_MAZE = 0;

/** Steps through open walls from `from` to `to`, both on one small floor. */
export function steps(walls: Walls, from: Room, to: Room): number {
  let step = 0;
  for (const ring of ringsFrom(walls, from)) {
    if (ring.some((room) => roomKey(room) === roomKey(to))) return step;
    step += 1;
  }
  throw new Error(`${roomKey(to)} is not reachable from ${roomKey(from)}`);
}

/**
 * Floor 2's hole room is two steps from its landing, so of its four rooms,
 * which every maze lays out as one chain, exactly one is off the path.
 */
export const FLOOR_TWO_PATH = 2;

function keepsFloorTwo(seed: string, answers: Cell[]): boolean {
  const [landing, below] = answers;
  if (landing === undefined || below === undefined) return true;
  return (
    steps(
      mazeWalls(maze({ seed, maze: FIRST_MAZE })),
      { n: 2, ...landing },
      { n: 2, x: below.x >> 1n, y: below.y >> 1n },
    ) === FLOOR_TWO_PATH
  );
}

/**
 * Plants a world of `floors` floors: a random 64-bit seed, and for each floor
 * but the last a landing room on the next floor, committed to. Its maze is its
 * own, whichever was picked for the world before: a pick is of floors as one
 * world's number lays them. The draw is
 * uniform among the worlds that keep `FLOOR_TWO_PATH`. The answers are the
 * landing rooms (`answers[n - 1]` on floor `n + 1`); the world alone cannot
 * yield them.
 */
export async function plant(
  floors: number,
  random: (bytes: Uint8Array) => void,
): Promise<{ world: World; answers: Cell[] }> {
  const { seed, answers } = draw(floors, random);
  const { hole } = seals(seed);
  const holes = await Promise.all(
    answers.map(async ({ x, y }, index) => hole.at({ n: index + 1, x, y })),
  );
  return { world: { seed, maze: FIRST_MAZE, holes }, answers };
}

/** A seed and landing rooms, redrawn whole until they keep `FLOOR_TWO_PATH`. */
function draw(
  floors: number,
  random: (bytes: Uint8Array) => void,
): { seed: string; answers: Cell[] } {
  for (;;) {
    const seed = bits(random, SEED_BITS).toString();
    const answers = Array.from({ length: floors - 1 }, (_, index) => ({
      x: bits(random, index + 1),
      y: bits(random, index + 1),
    }));
    if (keepsFloorTwo(seed, answers)) return { seed, answers };
  }
}
