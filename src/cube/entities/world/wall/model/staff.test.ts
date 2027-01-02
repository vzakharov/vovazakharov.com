import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cross3, dot3 } from '@/gpu/shared/view';

import { METRE } from '@/cube/shared/lib/room-shape';

import { wallsFrom } from '../../floor';
import { maze } from '../../maze';
import { METRO_FLOOR } from '../../metro';
import { type DoorWall, minus, type Quad, stepped, STEPS } from '../../room';
import { doorLeaf, type Leaf } from './door';
import { planted } from './planted';
import { staffPrint } from './plate-print';
import { staffBehind } from './staff';
import { kindIn } from './wall-kinds';

const rolled = maze(planted);
const SHUT: Leaf = { angle: 0, toward: 1 };
const INK = 0x22_24_28;

/** The doors about a tunnel with service passages along it. */
const doors = wallsFrom({ x: 264_192n, y: 261_312n }, 128)
  .map(
    ({ x, y, across }): DoorWall => ({
      n: METRO_FLOOR,
      x,
      y,
      isEast: across === 'east',
    }),
  )
  .filter((wall) => kindIn(rolled, wall) === 'door');

const inkOn = (wall: DoorWall, leaf = SHUT): Quad[] =>
  doorLeaf(wall, leaf).filter(({ paint }) => paint === INK);

describe('the words on the door of a backroom', () => {
  it('are on every door into one from the maze, read from there, and on none from the tracks', () => {
    const outside = new Set<string>();
    for (const wall of doors) {
      const behind = staffBehind(rolled, wall);
      const { n, x, y, isEast } = wall;
      const near = { n, x, y };
      const far = stepped(near, STEPS[isEast ? 0 : 1]);
      const isNear = rolled.isBackroom(near);
      if (isNear === rolled.isBackroom(far)) {
        assert.equal(behind, null);
        continue;
      }
      const reader = isNear ? far : near;
      outside.add(rolled.groundOf(reader));
      const ink = inkOn(wall);
      if (rolled.groundOf(reader) !== 'maze') {
        assert.equal(behind, null);
        assert.deepEqual(ink, []);
        continue;
      }
      assert.equal(behind, isNear ? -1 : 1);
      assert.equal(ink.length, staffPrint(wall).length);
      for (const { room } of ink) assert.deepEqual(room, reader);
    }
    assert.deepEqual([...outside].toSorted(), ['maze', 'tunnel']);
  });

  it('keep to the plate, and face whoever reads them', () => {
    const wall = doors.find((one) => staffBehind(rolled, one) !== null);
    assert.ok(wall);
    for (const leaf of [SHUT, { angle: 1.2, toward: -1 } as const]) {
      const ink = inkOn(wall, leaf);
      assert.ok(ink.length > 0);
      for (const { corners, normal } of ink) {
        const [a, b, , d] = corners;
        assert.ok(dot3(cross3(minus(b, a), minus(d, a)), normal) > 0);
        for (const [, up] of corners)
          assert.ok(up > 1.55 * METRE && up < 1.62 * METRE);
      }
    }
    for (const shape of doors.flatMap((one) => staffPrint(one)))
      for (const [across] of shape) assert.ok(Math.abs(across) < 0.1);
  });
});
