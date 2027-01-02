import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ROOM_DOORWAY } from '@/cube/shared/cube-boundary';
import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { Sides } from '@/cube/shared/lib/sides';
import {
  CORNER_AT,
  CORNERS,
  maze,
  mazeBuilt,
  type Quarter,
  type Room,
  type Setting,
  settingOf,
  shelfOf,
  squareWalls,
  traits,
  type Vec3,
} from '@/cube/entities/world';
import { slantedWalls, without } from '@/cube/entities/world/index.test-only';

import { type Bounds, boxed, overlap } from './bounds';
import { clearZones, shelfSpot } from './clear';

const SEED = '8675309';
const rolled = maze({ seed: SEED, maze: 0 });
const walls = mazeBuilt(rolled);
const looks = traits(SEED);

const QUARTERS: readonly Quarter[] = [
  { qx: 0, qy: 0 },
  { qx: 1, qy: 0 },
  { qx: 0, qy: 1 },
  { qx: 1, qy: 1 },
];

const ROOMS: readonly Room[] = [0n, 1n, 2n, 3n, 4n, 5n, 6n, 7n].flatMap((x) =>
  [0n, 3n, 7n].map((y) => ({ n: 4, x, y })),
);

const HOLED: Room = { n: 4, x: 0n, y: 0n };

const NO_DOORS = [false, false, false, false] as const;

/** The rest of a setting, which no clear zone depends on. */
const PLAIN = {
  grain: 0,
  plenty: 1,
  isRestroom: false,
  isByTrack: false,
  dress: 4,
};

const SHUT = [true, true, true, true] as const;

/** A room of four walls and no hole. */
const shutRoom = (room: Room, doors: Sides): Setting => ({
  room,
  ...squareWalls(SHUT),
  doors,
  hole: null,
  ...PLAIN,
});

describe('shelfSpot', () => {
  it('is where the world mounts the shelf', () => {
    for (const room of ROOMS) {
      for (const hole of QUARTERS) {
        const { at, mount } = shelfOf(rolled, walls.slants, room, hole);
        const spot = shelfSpot(settingOf(walls, looks, room, hole));
        assert.ok(spot);
        const [u, v] = spot;
        // A post stands a little in from the corner its shelf is filed under.
        const near = mount === 'post' ? 0.04 : 1e-9;
        assert.ok(Math.abs(u - at.u) < near && Math.abs(v - at.v) < near);
      }
    }
  });

  it('is nowhere in a room with no hole', () => {
    assert.equal(shelfSpot(shutRoom(HOLED, NO_DOORS)), null);
  });
});

const isIn = (zones: readonly Bounds[], at: Vec3): boolean =>
  zones.some((zone) => overlap(boxed(at, at), zone));

/** What stays clear of a room of four walls whose left halves and right halves are these. */
const halved = (left: Sides, right: Sides): Bounds[] =>
  clearZones({ ...shutRoom(HOLED, NO_DOORS), halves: [left, right] });

describe('clearZones', () => {
  const zones = clearZones({
    room: HOLED,
    ...squareWalls([true, false, true, true]),
    doors: NO_DOORS,
    hole: { qx: 1, qy: 0 },
    ...PLAIN,
  });
  const taken = (...at: Vec3) => isIn(zones, at);

  it('keeps a walkway along the open side only', () => {
    assert.ok(taken(0.5, 0.01, 0.9));
    assert.ok(!taken(0.5, 0.01, 0.7));
    assert.ok(!taken(0.5, 0.01, 0.1));
  });

  it('keeps the middle third of a closed wall at a sign’s height', () => {
    assert.ok(taken(0.03, 0.3, 0.5));
    assert.ok(!taken(0.03, 0.1, 0.5));
    assert.ok(!taken(0.03, 0.3, 0.2));
    assert.ok(taken(0.5, 0.3, 0.03));
  });

  it('keeps round the hole and round the shelf on the wall beside it', () => {
    assert.ok(taken(0.75, 0.01, 0.25));
    assert.ok(taken(0.6, 0.01, 0.12));
    assert.ok(taken(0.95, 0.01, 0.38));
    assert.ok(!taken(0.3, 0.01, 0.6));
  });
});

describe('the way in', () => {
  /** A point just inside the doorway's middle, a hand above the floor. */
  const sill = ((): Vec3 => {
    const along = (ROOM_DOORWAY.from + ROOM_DOORWAY.to) / 2 / ROOM_METRES;
    const inside = {
      east: [0.95, along],
      south: [along, 0.95],
      west: [0.05, along],
      north: [along, 0.05],
    } as const;
    const [x, z] = inside[ROOM_DOORWAY.wall];
    return [x, 0.02, z];
  })();
  const taken = (n: number) =>
    isIn(clearZones(shutRoom({ n, x: 0n, y: 0n }, NO_DOORS)), sill);

  it('is kept clear on floor 1, where the doorway is', () => {
    assert.ok(taken(1));
    assert.ok(!taken(2));
  });
});

describe('a door', () => {
  const { from, to } = ROOM_DOORWAY;
  const along = (from + to) / 2 / ROOM_METRES;
  const leaf = (to - from) / ROOM_METRES;
  const [doored, blank] = [SHUT, NO_DOORS].map((doors) =>
    clearZones(shutRoom(HOLED, doors)),
  );
  assert.ok(doored !== undefined && blank !== undefined);

  it('keeps its doorway and its leaf’s swing clear on each wall, floor to ceiling', () => {
    for (const [x, z] of [
      [0.98, along],
      [1 - leaf + 0.01, along],
      [along, 0.98],
      [0.02, along],
      [along, leaf - 0.01],
    ] as const) {
      assert.ok(isIn(doored, [x, 0.02, z]));
      assert.ok(isIn(doored, [x, 0.4, z]));
      assert.ok(!isIn(blank, [x, 0.02, z]));
    }
  });

  it('leaves the rest of its wall to stand against', () => {
    assert.ok(!isIn(doored, [0.95, 0.02, 0.3]));
  });
});

describe('a slanted wall', () => {
  it('keeps all past it clear, and nothing before it', () => {
    for (const corner of CORNERS) {
      const zones = clearZones({
        ...shutRoom(HOLED, NO_DOORS),
        ...slantedWalls(SHUT, corner),
      });
      const { u, v } = CORNER_AT[corner];
      const [past, touching, before] = [0.98, 0.52, 0.45].map((share) =>
        isIn(zones, [0.5 + (u - 0.5) * share, 0.01, 0.5 + (v - 0.5) * share]),
      );
      assert.deepEqual([past, touching, before], [true, true, false]);
    }
  });

  it('leaves the way clear through the half of a wall that is gone', () => {
    const eastLeft = halved(without(SHUT, 0), SHUT);
    assert.ok(isIn(eastLeft, [0.8, 0.01, 0.2]));
    assert.ok(!isIn(eastLeft, [0.8, 0.01, 0.8]));
    const westRight = halved(SHUT, without(SHUT, 2));
    assert.ok(isIn(westRight, [0.2, 0.01, 0.2]));
    assert.ok(!isIn(westRight, [0.2, 0.01, 0.8]));
  });

  it('keeps clear before a board just past the gap, at its height alone', () => {
    // On the half of the east wall that is left, and on a slanted wall instead.
    const half = halved(without(SHUT, 0), SHUT);
    const slanted = clearZones({
      ...shutRoom(HOLED, NO_DOORS),
      ...slantedWalls(SHUT, 0),
      halves: [without(SHUT, 0), without(SHUT, 0)],
    });
    for (const [zones, x, z] of [
      [half, 0.93, 0.66],
      [slanted, 0.85, 0.57],
    ] as const) {
      assert.ok(isIn(zones, [x, 0.3, z]));
      assert.ok(!isIn(zones, [x, 0.1, z]));
    }
  });
});
