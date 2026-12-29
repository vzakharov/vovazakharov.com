import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { eastKind, planted, southKind } from '../../wall';
import { adjacency, nativeWallsOf, sideOf } from './doorways.test-kit';
import { maze, mazeAfresh, type RolledMaze } from './maze';
import type { Sown } from './maze-dice';

const WORLDS: readonly Sown[] = [
  planted,
  { seed: '1', maze: 0 },
  { seed: '8675309', maze: 3 },
];

/** How many rooms the corridors lead to from the first. */
function reached(adj: number[][]): number {
  const seen = new Set([0]);
  for (const room of seen) for (const to of adj[room] ?? []) seen.add(to);
  return seen.size;
}

describe('a floor’s corridors', () => {
  for (const world of WORLDS) {
    for (let n = 1; n <= 8; n += 1) {
      it(`${world.seed}/${world.maze}, floor ${n}: join every room, one way between any two`, () => {
        const walls = nativeWallsOf(maze(world), n);
        const open = walls.filter(({ isOpen }) => isOpen);
        const rooms = sideOf(n) ** 2;
        assert.equal(reached(adjacency(n, open, () => true)), rooms);
        assert.equal(open.length, rooms - 1);
      });
    }
  }
});

const PATCH = 14n;

/** What stands in a wall, restrooms' doors among it. */
const doored = { east: eastKind, south: southKind };

/** What a wall is cut as, before there is any restroom. */
const bare: typeof doored = {
  east: (rolled, n, x, y) => rolled.cutKind(n, { across: 'east', x, y }),
  south: (rolled, n, x, y) => rolled.cutKind(n, { across: 'south', x, y }),
};

/** The kinds of the walls of a patch of floor `n`, from `(x, y)`, as letters. */
const patchOf = (
  rolled: RolledMaze,
  n: number,
  x: bigint,
  y: bigint,
  { east: eastOf, south: southOf } = doored,
): string =>
  Array.from({ length: Number(PATCH * PATCH) }, (_, i) => {
    const [east, south] = [x + (BigInt(i) % PATCH), y + BigInt(i) / PATCH];
    const kinds = [eastOf, southOf].map((ask) =>
      ask(rolled, n, east, south).charAt(0),
    );
    return kinds.join('');
  }).join('');

/** Corners of patches of deep floors, the very middle of the deepest among them. */
const PLACES = [
  [9, 100n, 120n],
  [23, 1_234_567n, 3_999_001n],
  [40, (1n << 38n) - 7n, (1n << 37n) + 5n],
  [66, (1n << 64n) - 7n, (1n << 64n) - 7n],
] as const;

describe('a wall', () => {
  it('is the same whatever was laid before it', () => {
    const [world] = WORLDS;
    assert.ok(world);
    const [one, other] = [mazeAfresh(world), mazeAfresh(world)];
    const before = PLACES.map(([n, x, y]) => patchOf(one, n, x, y));
    const after = PLACES.toReversed().map(([n, x, y]) =>
      patchOf(other, n, x, y),
    );
    assert.deepEqual(before, after.toReversed());
  });

  it('is another in another world, and in another maze of one world', () => {
    const laid = [
      { seed: '1', maze: 0 },
      { seed: '1', maze: 1 },
      { seed: '2', maze: 0 },
    ].map((world) => patchOf(maze(world), 20, 5000n, 7000n));
    assert.equal(new Set(laid).size, laid.length);
  });

  it('is asked for inside the floor alone', () => {
    const rolled = maze({ seed: '1', maze: 0 });
    assert.throws(() => eastKind(rolled, 3, 3n, 0n), /No wall east/u);
    assert.throws(() => southKind(rolled, 3, 0n, 3n), /No wall south/u);
    assert.throws(() => eastKind(rolled, 1, 0n, 0n), /No wall east/u);
    assert.throws(() => eastKind(rolled, 3, -1n, 0n), /Not a room/u);
    assert.throws(() => eastKind(rolled, 0, 0n, 0n), /Not a floor/u);
    assert.throws(() => eastKind(rolled, 67, 0n, 0n), RangeError);
  });
});

/** A short digest of a long text, by FNV-1a. */
function digest(text: string): string {
  let hash = 0x81_1c_9d_c5;
  for (const letter of text) {
    hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 0x01_00_01_93);
  }
  return (hash >>> 0).toString(16);
}

/** The digests of patches of floors small and deep, asked of `kinds`. */
function digests(kinds: typeof doored): string[] {
  const rolled = maze({ seed: '1', maze: 0 });
  const small = [5, 6, 7].map((n) => patchOf(rolled, n, 0n, 0n, kinds));
  const deep = PLACES.map(([n, x, y]) => patchOf(rolled, n, x, y, kinds));
  return [...small, ...deep].map((laid) => digest(laid));
}

// What players bought, drew and remember is kept by the walls they saw, and
// what they pinned by its restroom, so either law is changed on purpose or not
// at all.
it('the law lays the walls it always has', () => {
  assert.deepEqual(digests(bare), [
    'a17a1df8',
    '3c4a5639',
    'ee23c56a',
    '6b496f2e',
    '9de9c493',
    '2458cbf8',
    'a00ce2c1',
  ]);
});

it('the law stands the restrooms it always has', () => {
  assert.deepEqual(digests(doored), [
    '6ab338c4',
    '3c4a5639',
    'ee23c56a',
    '7813d19a',
    '34ff6af7',
    '2458cbf8',
    'a00ce2c1',
  ]);
});
