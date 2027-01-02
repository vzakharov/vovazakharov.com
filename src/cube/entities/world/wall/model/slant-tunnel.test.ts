import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { METRO_FLOOR, TRACK_CLEAR } from '../../metro';
import {
  cellsFrom,
  isSameCell,
  type Room,
  stepped,
  STEPS,
  wallAcross,
} from '../../room';
import { type Area, areasOf, gapsOf } from './areas';
import { CORNERS, halfAt, slantLine, turnedCorner } from './corner';
import { mazeDoored, wallsAround } from './doorway';
import { planted } from './planted';
import { opens } from './walls';

const rolled = maze(planted);
const walls = mazeDoored(rolled);
const { cutsOf, stands } = walls.slants;
const { groundOf, spansBy } = rolled;

/** The rooms about a tunnel whose tracks run aslant, with service doors and a station at its end. */
const rooms = cellsFrom({ x: 264_350n, y: 261_312n }, 24).map(
  (cell): Room => ({ n: METRO_FLOOR, ...cell }),
);
const inTunnel = rooms.filter((room) => groundOf(room) === 'tunnel');
const cut = inTunnel.filter((room) => cutsOf(room).length > 0);

/** The room whose floor `area` is a part of. */
const ownerOf = ({ room, corner }: Area): Room =>
  cutsOf(room).find((one) => one.corner === corner)?.beyond ?? room;

describe('the slanted walls of a tunnel', () => {
  it('are in a good many of its rooms, one to each, with nothing behind them', () => {
    assert.ok(cut.length > inTunnel.length / 8, `${cut.length} rooms`);
    for (const room of cut) {
      const [only, ...more] = cutsOf(room);
      assert.equal(only?.beyond, null);
      assert.deepEqual(more, []);
    }
  });

  it('are between two closed sides, whose walls stay behind them, in no room with a door', () => {
    for (const room of cut) {
      assert.ok(wallsAround(room).every((wall) => !walls.isDoor(wall)));
      for (const { corner } of cutsOf(room))
        for (const side of [corner, turnedCorner(corner, 1)]) {
          assert.ok(!opens(walls, room, STEPS[side]));
          const behind = halfAt(side, corner);
          assert.ok(stands(wallAcross(room, STEPS[side]), behind));
        }
    }
  });

  it('let a train by', () => {
    for (const room of cut)
      for (const { corner } of cutsOf(room)) {
        const [from, to] = slantLine(corner);
        for (const { from: near, to: far } of spansBy(room))
          for (const on of [0, 0.25, 0.5, 0.75, 1])
            for (const along of [0, 0.5, 1]) {
              const [u, v] = [
                Number(room.x) + from.u + (to.u - from.u) * on,
                Number(room.y) + from.v + (to.v - from.v) * on,
              ];
              const [east, south] = [
                near.at[0] + (far.at[0] - near.at[0]) * along,
                near.at[1] + (far.at[1] - near.at[1]) * along,
              ];
              assert.ok(Math.hypot(u - east, v - south) >= TRACK_CLEAR - 1e-6);
            }
      }
  });

  it('take corners off the rooms of the maze between two of them', () => {
    const given = rooms.filter(
      (room) =>
        groundOf(room) === 'maze' &&
        cutsOf(room).some(
          ({ beyond }) => beyond !== null && groundOf(beyond) !== 'maze',
        ),
    );
    assert.ok(given.length > 10, `${given.length} corners`);
  });

  it('leave no way but the doors and the arches between the tracks and the maze', () => {
    for (const area of rooms.flatMap((room) => areasOf(walls, room)))
      for (const { into } of gapsOf(walls, area)) {
        const grounds = new Set(
          [area, into].map((one) => groundOf(ownerOf(one))),
        );
        if (!grounds.has('maze')) continue;
        assert.ok(!grounds.has('tunnel'));
        if (!grounds.has('station')) continue;
        const step = STEPS.find((one) =>
          isSameCell(stepped(area.room, one), into.room),
        );
        assert.ok(step && walls.isArch(wallAcross(area.room, step)));
      }
  });

  it('are none in a build that has them off, which leaves the maze its own', () => {
    process.env.NEXT_PUBLIC_CUBE_TUNNEL_SLANTS = 'off';
    const straight = mazeDoored(rolled).slants;
    delete process.env.NEXT_PUBLIC_CUBE_TUNNEL_SLANTS;
    for (const room of inTunnel) assert.deepEqual(straight.cutsOf(room), []);
    const own = rooms.filter(
      (room) => groundOf(room) === 'maze' && straight.cutsOf(room).length > 0,
    );
    assert.ok(own.length > 0);
  });
});

describe('a corner of a tunnel', () => {
  it('is cut wherever the slant fits, and nowhere else', () => {
    for (const room of inTunnel) {
      if (wallsAround(room).some((wall) => walls.isDoor(wall))) continue;
      const isCornered = CORNERS.some((corner) =>
        [corner, turnedCorner(corner, 1)].every(
          (side) => !opens(walls, room, STEPS[side]),
        ),
      );
      if (!isCornered) assert.deepEqual(cutsOf(room), []);
    }
  });
});
