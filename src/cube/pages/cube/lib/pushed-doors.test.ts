import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Pushed } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { type Pose, type Room, roomAt, roomKey } from '@/cube/entities/world';

import { doorsKept, pushedOpen, widerOf } from './pushed-doors';

const HERE = '20/70/70';
const east: Pushed = { room: HERE, isEast: true, toward: 1, opens: 1000 };
const south: Pushed = { room: HERE, isEast: false, toward: 1, opens: 5000 };

const eye: Pose = {
  ...roomAt(HERE),
  u: 0.5,
  v: 0.5,
  yaw: 0,
  elevation: 0,
  scale: 1,
  eyeAbove: EYE_HEIGHT,
};

const seeing = (...keys: string[]): Map<string, Room> =>
  new Map(keys.map((key) => [key, roomAt(key)]));

const angleAt = (now: number, seen = seeing(HERE)): number | undefined =>
  pushedOpen([east], eye, seen, now)?.angle;

describe('a door a being throws open', () => {
  it('is there shut, stands open as the body comes and is shut again behind it', () => {
    assert.equal(angleAt(500), 0);
    assert.equal(angleAt(1300), Math.PI / 2);
    const shutting = angleAt(1700) ?? 0;
    assert.ok(shutting > 0 && shutting < Math.PI / 2);
    assert.equal(angleAt(1950), undefined);
  });
  it('is seen from a room in sight alone, and on its own floor', () => {
    assert.equal(angleAt(1300, seeing('20/90/70')), undefined);
    const under = { ...eye, n: 21 };
    assert.equal(pushedOpen([east], under, seeing(HERE), 1300), null);
  });
  it('shuts behind a being gone from sight, and stays shut before one that turned back', () => {
    assert.deepEqual(doorsKept([east, south], [], 1500), [east]);
    assert.deepEqual(doorsKept([east], [south], 1500), [east, south]);
    assert.deepEqual(doorsKept([east], [], 2000), []);
    const again = { ...east, opens: 1600 };
    assert.deepEqual(doorsKept([east], [again], 1500), [again]);
  });
  it('gives way to the door the body holds, but for the same one thrown wider', () => {
    const wall = { ...roomAt(HERE), isEast: true, toward: 1 as const };
    const [own, pushed] = [
      { ...wall, angle: 0.2 },
      { ...wall, angle: 1 },
    ];
    assert.equal(widerOf(own, pushed), pushed);
    assert.equal(widerOf(null, pushed), pushed);
    const other = { ...own, isEast: false };
    assert.equal(widerOf(other, pushed), other);
    assert.equal(roomKey(wall), HERE);
  });
});
