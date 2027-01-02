import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cross3, dot3, moved, type Vec3 } from '@/gpu/shared/view';

import { METRE } from '@/cube/shared/lib/room-shape';
import { themeOf } from '@/cube/entities/theme';
import {
  holesOf,
  isLost,
  type Lots,
  maze,
  mazeBuilt,
  opens,
  planted,
  type Quad,
  type Room,
  roomKey,
  settingOf,
  stepped,
  STEPS,
  suiteOf,
  traits,
  wayOut,
} from '@/cube/entities/world';

import { cctvEye, cctvOver, cctvsIn } from './cctv';
import { furnish } from './furnish';

const walls = mazeBuilt(maze(planted));

/** Some rooms of floor `n` that open on a side. */
const roomsOf = (n: number): Room[] =>
  Array.from({ length: 60 }, (_, at) => ({
    n,
    x: BigInt(100 + (at % 10)),
    y: BigInt(100 + Math.floor(at / 10)),
  })).filter((room) => STEPS.some((step) => opens(walls, room, step)));

const OPEN: readonly Room[] = [9, 20, 40]
  .flatMap((n) => roomsOf(n))
  .filter((room) => !isLost(walls, room));

const soldTo = (owned: ReadonlyArray<readonly [string, Room]>): Lots => ({
  sold: new Map(
    owned.map(([owner, room], at) => [roomKey(room), { owner, seq: at + 1 }]),
  ),
  viewer: null,
});

const less = (a: Vec3, b: Vec3): Vec3 => moved(a, b, -1);

/** Whether the way from `from` to `to` goes through `quad`. */
function isThrough({ corners, normal }: Quad, from: Vec3, to: Vec3): boolean {
  const [before, past] = [
    dot3(normal, less(from, corners[0])),
    dot3(normal, less(to, corners[0])),
  ];
  if (before * past >= 0) return false;
  const at = moved(from, less(to, from), before / (before - past));
  const sides = corners.map((corner, index) => {
    const next = corners[(index + 1) % 4] ?? corners[0];
    return dot3(normal, cross3(less(next, corner), less(at, corner)));
  });
  return sides.every((side) => side >= 0) || sides.every((side) => side <= 0);
}

const around = (room: Room): Room[] => STEPS.map((step) => stepped(room, step));

describe('cctvOver', () => {
  it('hangs in the room before the one it looks at the middle of', () => {
    for (const room of OPEN) {
      const cctv = cctvOver(walls, [room]);
      assert.ok(cctv !== null);
      const { step } = wayOut(walls, [room]);
      assert.deepEqual(cctv.room, stepped(room, step));
      const [x, y, z] = cctv.at;
      for (const side of [x, z]) assert.ok(side > 0.05 && side < 0.95);
      // Where its gaze comes down to the floor.
      const far = y / Math.tan(-cctv.elevation);
      assert.ok(Math.abs(x + far * Math.cos(cctv.yaw) - 0.5 + step[0]) < 1e-9);
      assert.ok(Math.abs(z + far * Math.sin(cctv.yaw) - 0.5 + step[1]) < 1e-9);
    }
  });

  it('has nothing that stands in its room at its glass', async () => {
    const roomTraits = traits(planted.seed);
    // Floors of tall things, which stand in the corners.
    const cctvs = [11, 36, 38, 46, 56].flatMap((n) =>
      roomsOf(n).flatMap((room) => cctvOver(walls, [room]) ?? []),
    );
    const holeOf = await holesOf(
      planted,
      cctvs.map(({ room }) => room),
    );
    for (const cctv of cctvs) {
      const { room, yaw, elevation } = cctv;
      const setting = settingOf(walls, roomTraits, room, holeOf(room));
      const { u, eyeAbove, v } = cctvEye(cctv, 0);
      // Two metres down its gaze.
      const [along, down] = [Math.cos(elevation), Math.sin(elevation)];
      const gaze: Vec3 = [along * Math.cos(yaw), down, along * Math.sin(yaw)];
      const to = moved([u, eyeAbove, v], gaze, 2 * METRE);
      const isShut = furnish(setting, themeOf(room.n).decor).some((quad) =>
        isThrough(quad, [u, eyeAbove, v], to),
      );
      assert.ok(!isShut, roomKey(room));
    }
  });

  it('turns to either side and back, its glass by the point it turns about', () => {
    const [room] = OPEN;
    assert.ok(room !== undefined);
    const cctv = cctvOver(walls, [room]);
    assert.ok(cctv !== null);
    const turned = Array.from(
      { length: 240 },
      (_, tenth) => cctvEye(cctv, 1e6 + tenth / 10).yaw - cctv.yaw,
    );
    assert.ok(Math.abs(Math.max(...turned) - 0.3) < 1e-9);
    assert.ok(Math.abs(Math.min(...turned) + 0.3) < 1e-9);
    const { u, v } = cctvEye(cctv, 7);
    assert.ok(Math.hypot(u - cctv.at[0], v - cctv.at[2]) < 0.05);
  });
});

describe('cctvsIn', () => {
  it('has one camera over a suite, the very one its owner sees it by', () => {
    for (const room of OPEN) {
      const owned = [room, stepped(room, STEPS[0]), stepped(room, STEPS[1])];
      const keys = new Set(owned.map((own) => roomKey(own)));
      const suite = suiteOf(walls, room, (key) => keys.has(key));
      const rooms = new Map(
        owned.flatMap((own) => around(own)).map((own) => [roomKey(own), own]),
      );
      const lots = soldTo(owned.map((own) => ['anna', own] as const));
      const expected = cctvOver(walls, suite);
      assert.deepEqual(
        cctvsIn(walls, lots, [...rooms.values()]),
        expected === null ? [] : [expected],
      );
    }
  });

  it('has none over a room the world has taken', () => {
    const [room] = OPEN;
    assert.ok(room !== undefined);
    const lots = soldTo([['anna', room]]);
    assert.equal(cctvsIn(walls, lots, around(room)).length, 1);
    const taken = { ...walls, isMetro: () => true };
    assert.deepEqual(cctvsIn(taken, lots, around(room)), []);
  });

  it('hangs those over two owners apart in the one room between', () => {
    let met = 0;
    for (const front of OPEN) {
      const owned = around(front).map(
        (room, side) => [`owner ${String(side)}`, room] as const,
      );
      const cctvs = cctvsIn(walls, soldTo(owned), [front]);
      for (const [index, { at }] of cctvs.entries()) {
        for (const other of cctvs.slice(index + 1)) {
          met += 1;
          const apart = Math.hypot(at[0] - other.at[0], at[2] - other.at[2]);
          assert.ok(apart > 0.1, `${roomKey(front)}: ${String(apart)}`);
        }
      }
    }
    assert.ok(met > 0);
  });
});
