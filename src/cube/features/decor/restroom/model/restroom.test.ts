import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import {
  maze,
  mazeDoored,
  planted,
  restroomBy,
  type Setting,
  settingOf,
  traits,
  WALL_HALF,
} from '@/cube/entities/world';

import {
  type Bounds,
  boundsOf,
  clearZones,
  column,
  INSIDE,
  isClear,
  overlap,
  within,
} from '../../place';
import { restroomPlan } from './plan';
import { isInStall, pinSpotIn, restroomThings } from './restroom';

const FLOORS = [3, 4, 10, 20, 27, 58];

/** How many blocks of each floor are searched, a restroom in each. */
const BLOCKS = 60;

/** The most quads a restroom is made of: far over any other room's, since a closed one is drawn alone. */
const MOST_QUADS = 2600;

const rolled = maze(planted.seed);
const walls = mazeDoored(rolled);
const found = traits(planted.seed);

const restrooms: Setting[] = FLOORS.flatMap((n) =>
  Array.from({ length: BLOCKS }, (_, i) => {
    const block = {
      x: 32n * BigInt(i % 10),
      y: 16n * BigInt(Math.floor(i / 10)),
    };
    return restroomBy(rolled, { n, ...block });
  }).flatMap((restroom) =>
    restroom === null ? [] : [settingOf(walls, found, restroom.room, null)],
  ),
);

describe('restroomThings', () => {
  it('fits every restroom with stalls and sinks', () => {
    assert.ok(restrooms.length > 200, String(restrooms.length));
    for (const setting of restrooms) {
      const { bank, sinks } = restroomPlan(setting);
      assert.ok(bank.stalls.length >= 2, `${String(setting.room.n)} stalls`);
      assert.ok(sinks.middles.length > 0);
    }
  });

  it('keeps everything inside the room and out of the way in', () => {
    for (const setting of restrooms) {
      const zones = clearZones(setting);
      for (const { thing, quads } of restroomThings(setting)) {
        for (const quad of quads) {
          const bounds = boundsOf([quad]);
          assert.ok(within(bounds, INSIDE), thing);
          // The drain is flush with the floor, to be walked over.
          assert.ok(thing === 'drain' || isClear(bounds, zones), thing);
        }
      }
    }
  });

  it('leaves the middle of the room to land in', () => {
    const middle = column(0.45, 0.45, 0.55, 0.55);
    for (const setting of restrooms) {
      for (const { thing, quads } of restroomThings(setting)) {
        if (thing === 'drain') continue;
        assert.ok(!overlap(boundsOf(quads), middle, -1e-6), thing);
      }
    }
  });

  it('stays within its budget', () => {
    for (const setting of restrooms) {
      const quads = restroomThings(setting).flatMap((each) => each.quads);
      assert.ok(quads.length <= MOST_QUADS, String(quads.length));
    }
  });

  it('always has a stall standing open, and differs from room to room', () => {
    const looks = new Set<string>();
    for (const setting of restrooms) {
      const { bank, sinks, urinals, hung } = restroomPlan(setting);
      assert.ok(bank.stalls.some(({ door }) => door.angle > 1));
      looks.add(
        JSON.stringify([
          bank.wall,
          bank.stalls.map(({ from, door }) => [from, door.angle]),
          sinks.middles,
          urinals?.middles ?? [],
          hung.map(({ as, midway }) => [as, midway]),
        ]),
      );
    }
    assert.equal(looks.size, restrooms.length);
  });

  it('is the same for the same setting', () => {
    for (const setting of restrooms.slice(0, 20)) {
      assert.deepEqual(restroomThings(setting), restroomThings(setting));
    }
  });
});

/** `setting`'s restroom's spot, and the point `out` metres before it, `[east, south]` in room sides. */
function spotOf(setting: Setting) {
  const spot = pinSpotIn(setting);
  assert.ok(spot !== null);
  const { at, facing } = spot;
  const before = (out: number) => ({
    u: at.u + (facing.u * out) / ROOM_METRES,
    v: at.v + (facing.v * out) / ROOM_METRES,
  });
  return { ...spot, before };
}

describe('pinSpotIn', () => {
  it('is on the tiles of every restroom, facing into it', () => {
    for (const setting of restrooms) {
      const { at, facing, before } = spotOf(setting);
      const { u, v } = before(0.5);
      assert.ok([u, v].every((along) => along > 0 && along < 1));
      const off = facing.u === 0 ? at.v : at.u;
      const offWall = Math.min(off, 1 - off);
      assert.ok(Math.abs(offWall - WALL_HALF) < 1e-9, String(off));
    }
  });

  it('is in plain sight from inside its stall and from before its open door', () => {
    const half = [0.105, 0.149];
    for (const setting of restrooms) {
      const { facing, hungAt, before } = spotOf(setting);
      const [near, far] = [before(0.002), before(2)];
      const [wide, tall] = half.map((each) => each / ROOM_METRES);
      assert.ok(wide !== undefined && tall !== undefined);
      const [du, dv] = [Math.abs(facing.v) * wide, Math.abs(facing.u) * wide];
      const seen: Bounds = {
        least: [
          Math.min(near.u, far.u) - du,
          hungAt - tall,
          Math.min(near.v, far.v) - dv,
        ],
        most: [
          Math.max(near.u, far.u) + du,
          hungAt + tall,
          Math.max(near.v, far.v) + dv,
        ],
      };
      for (const { thing, quads } of restroomThings(setting)) {
        for (const quad of quads) {
          assert.ok(!overlap(boundsOf([quad]), seen, -1e-6), thing);
        }
      }
    }
  });

  it('is reached from inside its stall alone', () => {
    for (const setting of restrooms) {
      const { before, ...spot } = spotOf(setting);
      assert.ok(isInStall(spot, before(0.5)));
      assert.ok(isInStall(spot, before(1.4)));
      assert.ok(!isInStall(spot, before(1.7)));
      assert.ok(!isInStall(spot, { u: 0.5, v: 0.5 }));
    }
  });

  it('is null in any other room', () => {
    const [setting] = restrooms;
    assert.ok(setting !== undefined);
    assert.equal(pinSpotIn({ ...setting, isRestroom: false }), null);
  });
});
