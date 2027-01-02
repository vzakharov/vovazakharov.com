import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomsAcross } from '@/cube/shared/lib/room-shape';

import { maze } from '../../maze';
import { type Ground, METRO_FLOOR } from '../../metro';
import { cellsFrom, type Pose, type Room, roomKey } from '../../room';
import { type HoleOf, planted, type Walls } from '../../wall';
import { drawsFrom, mazeWalls, pathWalls } from '../../wall/index.test-only';
import { seenFrom, sight, withBelow } from './sight';

const pose: Pose = {
  n: 66,
  x: 1n << 60n,
  y: 1n << 61n,
  u: 0.5,
  v: 0.5,
  eyeAbove: 0.32,
  scale: 1,
  yaw: 0,
  elevation: 0,
};

const keys = (rooms: readonly Room[]): string[] =>
  rooms.map((room) => roomKey(room)).toSorted();

const closed: Walls = { isOpenEast: () => false, isOpenSouth: () => false };

/** Open only along the eye's row, east of it, for `length` rooms. */
const eastward = (length: number): Walls => ({
  isOpenEast: (_, x, y) =>
    y === pose.y && x >= pose.x && x < pose.x + BigInt(length),
  isOpenSouth: () => false,
});

describe('sight', () => {
  it('sees the eye’s own room first, walled in or not', () => {
    assert.deepEqual(keys(sight(pose, 24, closed).near), keys([pose]));
    assert.equal(
      roomKey(sight(pose, 24, eastward(3)).near[0] ?? pose),
      roomKey(pose),
    );
  });

  it('puts over each near room the room whose slab it is', () => {
    const { near, above } = sight(pose, 24, eastward(5));
    assert.equal(near.length, 6);
    assert.deepEqual(
      keys(above),
      keys(
        [...new Set(near.map(({ x, y }) => `${x >> 1n}/${y >> 1n}`))].map(
          (cell) => {
            const [x = '', y = ''] = cell.split('/');
            return { n: 65, x: BigInt(x), y: BigInt(y) };
          },
        ),
      ),
    );
  });
});

describe('withBelow', () => {
  it('sees no floor below when no near room has a hole', () => {
    const seen = sight(pose, 24, eastward(4));
    assert.deepEqual(withBelow(seen, () => null).below, []);
  });

  it('sees exactly the four rooms under the one holed room', () => {
    const { n, x, y } = pose;
    const holed = { n, x: x + 2n, y };
    const holeOf: HoleOf = (room) =>
      roomKey(room) === roomKey(holed) ? { qx: 1, qy: 1 } : null;
    const { below } = withBelow(sight(pose, 24, eastward(4)), holeOf);
    assert.deepEqual(
      keys(below),
      keys([
        { n: 67, x: 2n * holed.x, y: 2n * holed.y },
        { n: 67, x: 2n * holed.x + 1n, y: 2n * holed.y },
        { n: 67, x: 2n * holed.x, y: 2n * holed.y + 1n },
        { n: 67, x: 2n * holed.x + 1n, y: 2n * holed.y + 1n },
      ]),
    );
  });
});

const N = 66;
const X = 1n << 60n;
const Y = (1n << 61n) + 7n;

/** A room `east` and `south` of `(X, Y)` on floor 66. */
const at = (east: number, south: number): Room => ({
  n: N,
  x: X + BigInt(east),
  y: Y + BigInt(south),
});

/** The straight run of rooms from `from` to `to`, both ends included. */
const run = ({ n, x, y }: Room, to: Room): Room[] => {
  const dx = Number(to.x - x);
  const dy = Number(to.y - y);
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: steps + 1 }, (_, i) => ({
    n,
    x: x + BigInt(Math.sign(dx) * i),
    y: y + BigInt(Math.sign(dy) * i),
  }));
};

const keySet = (rooms: readonly Room[]): Set<string> =>
  new Set(rooms.map((room) => roomKey(room)));

const isSouthEast = (x: bigint, y: bigint): boolean => x >= X && y >= Y;
const isInHalls = (x: bigint, y: bigint): boolean =>
  isSouthEast(x, y) && x < X + 12n && y < Y + 6n;

describe('seenFrom', () => {
  it('sees its own room behind four closed walls', () => {
    assert.deepEqual(
      keySet(seenFrom(at(0, 0), 24, pathWalls())),
      keySet([at(0, 0)]),
    );
  });

  it('sees a straight corridor to its end', () => {
    const corridor = run(at(0, 0), at(12, 0));
    const seen = seenFrom(at(0, 0), 24, pathWalls(corridor));
    assert.deepEqual(keySet(seen), keySet(corridor));
  });

  it('stops a corridor at the far bound', () => {
    const corridor = run(at(0, 0), at(-40, 0));
    const seen = keySet(seenFrom(at(0, 0), 10, pathWalls(corridor)));
    assert.ok(seen.has(roomKey(at(-11, 0))));
    assert.ok(!seen.has(roomKey(at(-12, 0))));
  });

  it('sees nothing behind a solid wall', () => {
    const corridor = run(at(0, 0), at(0, 5));
    const beyond = run(at(1, 0), at(1, 5));
    const seen = keySet(seenFrom(at(0, 0), 24, pathWalls(corridor, beyond)));
    for (const room of beyond) assert.ok(!seen.has(roomKey(room)));
  });

  it('sees round an L-turn as far as a line bends', () => {
    const leg = run(at(0, 0), at(5, 0));
    const turn = run(at(5, 0), at(5, 6));
    const seen = keySet(seenFrom(at(0, 0), 24, pathWalls(leg, turn)));
    for (const room of leg) assert.ok(seen.has(roomKey(room)));
    for (const room of turn.slice(2)) {
      assert.ok(!seen.has(roomKey(room)), roomKey(room));
    }
  });

  it('sees through a side door but not back along it', () => {
    const corridor = run(at(0, 0), at(4, 0));
    const side = run(at(4, 0), at(4, -1));
    const back = run(at(4, -1), at(0, -1));
    const seen = keySet(
      seenFrom(at(0, 0), 24, pathWalls(corridor, side, back)),
    );
    assert.ok(seen.has(roomKey(at(4, -1))));
    for (const room of back.slice(1)) assert.ok(!seen.has(roomKey(room)));
  });

  it('sees nothing round the end of a wall it can only look along', () => {
    const turn = [at(0, 0), at(1, 0), at(1, -1), at(0, -1)];
    const seen = seenFrom(at(0, 0), 24, pathWalls(turn));
    assert.deepEqual(keySet(seen), keySet(turn.slice(0, 3)));
  });

  it('sees past a room a loop reaches first by a bent walk', () => {
    const loop = [at(0, 0), at(0, 1), at(-1, 1), at(-1, 0), at(0, 0)];
    const north = run(at(-1, 0), at(-1, -1));
    const seen = keySet(seenFrom(at(0, 0), 24, pathWalls(loop, north)));
    assert.ok(seen.has(roomKey(at(-1, -1))));
  });

  it('sees all there is of an open floor', () => {
    const open: Walls = {
      isOpenEast: (_, x, y) => isSouthEast(x, y),
      isOpenSouth: (_, x, y) => isSouthEast(x, y),
    };
    const seen = seenFrom(at(0, 0), 24, open);
    const within = Array.from({ length: 26 * 26 }, (_, nth) =>
      at(nth % 26, Math.floor(nth / 26)),
    ).filter(
      ({ x, y }) =>
        Math.hypot(
          Math.max(0, Number(x - X) - 1),
          Math.max(0, Number(y - Y) - 1),
        ) <= 24,
    );
    assert.deepEqual(keySet(seen), keySet(within));
  });

  it('sees of a hall what shows through its door', () => {
    const rows = [0, 1, 2, 3, 4, 5];
    const halls: Walls = {
      isOpenEast: (_, x, y) =>
        isInHalls(x, y) && isInHalls(x + 1n, y) && (x !== X + 5n || y === Y),
      isOpenSouth: (_, x, y) => isInHalls(x, y) && isInHalls(x, y + 1n),
    };
    const seen = keySet(seenFrom(at(5, 3), 24, halls));
    for (const row of rows) assert.ok(seen.has(roomKey(at(0, row))));
    assert.ok(seen.has(roomKey(at(6, 0))));
    for (const row of rows.slice(1)) {
      assert.ok(!seen.has(roomKey(at(6, row))));
      assert.ok(!seen.has(roomKey(at(11, row))));
    }
  });

  it('never asks past the cube from its corner', () => {
    const corner: Room = { n: 3, x: 0n, y: 0n };
    const corridor = run(corner, { n: 3, x: 3n, y: 0n });
    const down = run({ n: 3, x: 3n, y: 0n }, { n: 3, x: 3n, y: 3n });
    const seen = seenFrom(corner, 24, pathWalls(corridor, down));
    assert.ok(keySet(seen).has('3/3/1'));
  });
});

/**
 * The rooms a ray from `(u, v)` in `start` reaches along `angle` before a
 * closed wall or `far` room sides: a grid walk, one wall crossed at a time.
 */
function rayRooms(
  walls: Walls,
  { n, x, y }: Room,
  [u, v]: readonly [number, number],
  angle: number,
  far: number,
): Room[] {
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  const stepX = dx > 0 ? 1n : -1n;
  const stepY = dy > 0 ? 1n : -1n;
  let nextX = Math.abs((dx > 0 ? 1 - u : u) / dx);
  let nextY = Math.abs((dy > 0 ? 1 - v : v) / dy);
  const reached: Room[] = [];
  let [cx, cy] = [x, y];
  for (;;) {
    const alongX = nextX < nextY;
    if (Math.min(nextX, nextY) > far) return reached;
    const open = alongX
      ? walls.isOpenEast(n, stepX > 0n ? cx : cx - 1n, cy)
      : walls.isOpenSouth(n, cx, stepY > 0n ? cy : cy - 1n);
    if (!open) return reached;
    if (alongX) {
      cx += stepX;
      nextX += Math.abs(1 / dx);
    } else {
      cy += stepY;
      nextY += Math.abs(1 / dy);
    }
    reached.push({ n, x: cx, y: cy });
  }
}

/** Every room a ray reaches from the eye's room or one it opens into is in its sight. */
function assertHolds(
  walls: Walls,
  eye: Pose,
  far: number,
  random: () => number,
): void {
  const { near } = sight(eye, far, walls);
  const seen = keySet(near);
  const { n, x, y } = eye;
  const starts = [
    { n, x, y },
    ...(walls.isOpenEast(n, x, y) ? [{ n, x: x + 1n, y }] : []),
    ...(walls.isOpenEast(n, x - 1n, y) ? [{ n, x: x - 1n, y }] : []),
    ...(walls.isOpenSouth(n, x, y) ? [{ n, x, y: y + 1n }] : []),
    ...(walls.isOpenSouth(n, x, y - 1n) ? [{ n, x, y: y - 1n }] : []),
  ];
  for (const start of starts) {
    for (let ray = 0; ray < 64; ray += 1) {
      const from = [random(), random()] as const;
      const angle = random() * 2 * Math.PI;
      for (const room of rayRooms(walls, start, from, angle, far)) {
        assert.ok(
          seen.has(roomKey(room)),
          `${roomKey(eye)} → ${roomKey(room)}`,
        );
      }
    }
  }
}

describe('sight on a rolled maze', () => {
  it('holds every room a ray reaches from the eye’s room or one it opens into', () => {
    const walls = mazeWalls(maze({ seed: '8675309', maze: 0 }));
    const random = drawsFrom(1);
    for (const n of [4, 10, 60]) {
      for (let trial = 0; trial < 12; trial += 1) {
        const side = Number(roomsAcross(n) < 1024n ? roomsAcross(n) : 1024n);
        const x = BigInt(Math.floor(random() * side));
        const y = BigInt(Math.floor(random() * side));
        assertHolds(walls, { ...pose, n, x, y }, 12, random);
      }
    }
  });

  it('holds them in the metro’s halls and tunnels too', () => {
    const rolled = maze(planted);
    const walls = mazeWalls(rolled);
    const random = drawsFrom(2);
    const corner = { x: 264_310n, y: 261_280n };
    const grounds = new Set<Ground>();
    for (const cell of cellsFrom(corner, 50)) {
      const ground = rolled.groundOf({ n: METRO_FLOOR, ...cell });
      if (ground === 'maze' || random() > 0.06) continue;
      grounds.add(ground);
      assertHolds(walls, { ...pose, n: METRO_FLOOR, ...cell }, 24, random);
    }
    assert.ok(grounds.has('station') && grounds.has('tunnel'));
  });
});
