import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Lots,
  maze,
  mazeDoored,
  opens,
  planted,
  type Room,
  roomKey,
  stepped,
  STEPS,
  suiteOf,
  wayOut,
} from '@/cube/entities/world';

import { cctvEye, cctvOver, cctvsIn } from './cctv';

const walls = mazeDoored(maze(planted.seed));

const OPEN: readonly Room[] = [9, 20, 40]
  .flatMap((n) =>
    Array.from({ length: 60 }, (_, at) => ({
      n,
      x: BigInt(100 + (at % 10)),
      y: BigInt(100 + Math.floor(at / 10)),
    })),
  )
  .filter((room) => STEPS.some((step) => opens(walls, room, step)));

const MOUNT = { at: { u: 0, v: 0.5 }, facing: { u: 1, v: 0 }, onPost: false };

const soldTo = (owned: ReadonlyArray<readonly [string, Room]>): Lots => ({
  sold: new Map(
    owned.map(([owner, room]) => [roomKey(room), { owner, mount: MOUNT }]),
  ),
  viewer: null,
});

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
      const suite = suiteOf(room, (key) => keys.has(key));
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
