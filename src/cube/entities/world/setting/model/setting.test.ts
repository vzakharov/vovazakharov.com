import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mazeBuilt } from '../../footing';
import { maze } from '../../maze';
import { face, type Room, stepped, STEPS } from '../../room';
import { CORNERS, doorSides, opens, STRAIGHT, turnedCorner } from '../../wall';
import {
  closedSides,
  inPlace,
  settingOf,
  squareWalls,
  wallsIn,
} from './setting';
import { traits } from './traits';

const SEED = '8675309';
const walls = mazeBuilt(maze({ seed: SEED, maze: 0 }));
const rolled = traits(SEED);
const room: Room = { n: 5, x: 3n, y: 9n };

describe('closedSides', () => {
  it('answers for each side in step order', () => {
    assert.deepEqual(
      closedSides(walls, room),
      STEPS.map((step) => !opens(walls, room, step)),
    );
  });

  it('closes every side of the one room of floor 1', () => {
    assert.deepEqual(closedSides(walls, { n: 1, x: 0n, y: 0n }), [
      true,
      true,
      true,
      true,
    ]);
  });
});

describe('wallsIn', () => {
  const rooms = Array.from({ length: 256 }, (_, at): Room => {
    const [x, y] = [BigInt(at % 16), BigInt(Math.floor(at / 16))];
    return { n: 5, x, y };
  });

  it('is square where the floor has no slanted walls', () => {
    const straight = { ...walls, slants: STRAIGHT };
    for (const at of rooms) {
      const walled = wallsIn(straight, at);
      assert.deepEqual(walled, squareWalls(walled.closed));
    }
  });

  it('cuts corners only between closed sides, whose halves beside them are not there', () => {
    let cut = 0;
    for (const at of rooms) {
      const { closed, halves, cuts } = wallsIn(walls, at);
      const [lefts, rights] = halves;
      for (const side of CORNERS) {
        const next = turnedCorner(side, 1);
        assert.ok(closed[side] || (!lefts[side] && !rights[side]));
        if (!cuts[side]) continue;
        cut += 1;
        assert.ok(closed[side] && closed[next]);
        assert.ok(!rights[side] && !lefts[next]);
      }
    }
    assert.ok(cut > 0);
  });

  it('is one wall from both rooms it parts, but where one of them has it behind a slanted wall', () => {
    for (const at of rooms) {
      for (const side of CORNERS) {
        const over = stepped(at, STEPS[side]);
        if (over.x < 0n || over.y < 0n || over.x > 15n || over.y > 15n) {
          continue;
        }
        const [here, there] = [wallsIn(walls, at), wallsIn(walls, over)];
        const [next, back, before] = [
          turnedCorner(side, 1),
          turnedCorner(side, 2),
          turnedCorner(side, 3),
        ];
        if (!here.cuts[before] && !there.cuts[back]) {
          assert.equal(here.halves[0][side], there.halves[1][back]);
        }
        if (!here.cuts[side] && !there.cuts[next]) {
          assert.equal(here.halves[1][side], there.halves[0][back]);
        }
      }
    }
  });
});

describe('settingOf', () => {
  it('gives the room its walls, its doors, its hole and its own word', () => {
    const hole = { qx: 1, qy: 0 } as const;
    const { grain } = rolled.room.at(room);
    assert.deepEqual(settingOf(walls, rolled, room, hole), {
      room,
      ...wallsIn(walls, room),
      doors: doorSides(walls, room),
      hole,
      grain,
      isRestroom: false,
      isByTrack: false,
      dress: room.n,
      plenty: 1,
    });
  });

  it('marks as doors only closed sides, and some of them on a deep floor', () => {
    let doors = 0;
    for (let x = 0n; x < 16n; x += 1n) {
      for (let y = 0n; y < 16n; y += 1n) {
        const at = { n: 5, x, y };
        const { closed, doors: held } = settingOf(walls, rolled, at, null);
        for (const [side, isDoor] of held.entries()) {
          assert.ok(!isDoor || closed[side] === true);
          if (isDoor) doors += 1;
        }
      }
    }
    assert.ok(doors > 0);
  });
});

describe('inPlace', () => {
  it('stands a quad of the room’s frame at the room’s place and size', () => {
    const quad = face([0, 0, 0], [1, 0, 0], [0, 0.5, 0], room, 'wood');
    const [stood] = inPlace([quad], { origin: [2, -0.25, 1], roomSide: 0.5 });
    assert.ok(stood);
    assert.deepEqual(stood.corners, [
      [2, -0.25, 1],
      [2.5, -0.25, 1],
      [2.5, 0, 1],
      [2, 0, 1],
    ]);
    assert.deepEqual(stood.normal, quad.normal);
    assert.equal(stood.surface, 'wood');
  });
});
