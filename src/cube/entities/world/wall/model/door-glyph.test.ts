import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cross3, dot3 } from '@/gpu/shared/view';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { METRE } from '@/cube/shared/lib/room-shape';

import { maze } from '../../maze';
import { type DoorWall, isInnerWall, minus, roomKey } from '../../room';
import { doorLeaf, type Leaf, LEAF_HALF } from './door';
import { planted } from './planted';
import { restroomsFrom } from './restroom';
import { RESTROOM_SIGN } from './restroom-sign';

const rolled = maze(planted);

const restrooms = [7, 10, 20, 27, 58].flatMap((n) =>
  restroomsFrom(rolled, { n, x: 0n, y: 0n }, 12),
);

/** How many quads it takes: one between each two lines of a part. */
const QUADS = RESTROOM_SIGN.parts.reduce(
  (sum, lines) => sum + lines.length - 1,
  0,
);

const SHUT: Leaf = { angle: 0, toward: 1 };

/** What is on the number plates of the leaf in `door`: the only thing on one in ink. */
const glyphOn = (door: DoorWall, leaf = SHUT) =>
  doorLeaf(door, leaf).filter(
    ({ surface, paint = Infinity }) =>
      surface === 'paper' && paint < 0x40_40_40,
  );

describe('the toilet on a restroom’s door', () => {
  it('is met on doors in each kind of wall, from either side', () => {
    const kinds = new Set(
      restrooms.map(
        ({ room, door }) =>
          `${String(door.isEast)} ${String(roomKey(room) === roomKey(door))}`,
      ),
    );
    assert.equal(kinds.size, 4);
  });

  it('is in the middle of the leaf’s outer face, at the height of an eye', () => {
    for (const { room, door } of restrooms) {
      const quads = glyphOn(door);
      assert.equal(quads.length, QUADS);
      for (const { corners, room: outside } of quads) {
        assert.notEqual(roomKey(outside), roomKey(room));
        for (const [east, up, south] of corners) {
          const [along, across] = door.isEast ? [south, east] : [east, south];
          const off = Math.min(Math.abs(across), Math.abs(1 - across));
          assert.ok(off > LEAF_HALF && off < LEAF_HALF + 0.003 * METRE);
          assert.ok(Math.abs(along - DOORWAY_CUT.middle) < 0.03 * METRE);
          assert.ok(up > 1.55 * METRE && up < 1.62 * METRE);
        }
      }
    }
  });

  it('stands on its foot with the cistern to the left, for whoever is before the door', () => {
    for (const { door } of restrooms) {
      const [cistern, rim, ...under] = glyphOn(door);
      const foot = under.at(-1);
      assert.ok(cistern && rim && foot);
      const { corners, normal } = cistern;
      const right = cross3([0, 1, 0], normal);
      const from = minus(corners[1], rim.corners[1]);
      assert.ok(dot3(from, right) < 0);
      assert.ok(corners[0][1] > rim.corners[2][1]);
      assert.ok(foot.corners[0][1] < rim.corners[0][1]);
    }
  });

  it('is lit from the side it faces, however the leaf is swung', () => {
    for (const { door } of restrooms) {
      for (const leaf of [SHUT, { angle: 1.2, toward: -1 } as const]) {
        const quads = glyphOn(door, leaf);
        assert.equal(quads.length, QUADS);
        for (const { corners, normal } of quads) {
          const [a, b, , d] = corners;
          assert.ok(dot3(cross3(minus(b, a), minus(d, a)), normal) > 0);
        }
      }
    }
  });

  it('is on no other door', () => {
    for (const { door } of restrooms) {
      const beside = { ...door, isEast: !door.isEast };
      if (isInnerWall(beside)) assert.deepEqual(glyphOn(beside), []);
    }
  });
});
