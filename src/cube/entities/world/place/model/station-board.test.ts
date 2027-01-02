import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { METRO_FLOOR } from '../../metro';
import { cellsFrom, type Room, stepped } from '../../room';
import { mazeDoored } from '../../wall';
import { sidesOf } from './mount';
import { type StationBoard, stationBoardsSeen } from './station-board';

const walls = mazeDoored(maze({ seed: '20261114', maze: 7 }));
/** Two regions either way, with the stations at their corners. */
const ACROSS = 144;
const near: Room[] = cellsFrom({ x: 262_340n, y: 262_180n }, ACROSS).map(
  (cell) => ({ n: METRO_FLOOR, ...cell }),
);
const view = { near, below: [], above: [], overhead: null, topmost: null };
const boards = stationBoardsSeen(walls, view, () => null, []);
const isOverArch = ({ says }: StationBoard): boolean => says === 'arch';
/** Those on the walls of the stations themselves. */
const hung = boards.filter((board) => !isOverArch(board));

describe('the boards of the stations', () => {
  it('hang only in a station, on a wall with no door in it, and say that station', () => {
    assert.ok(hung.length > 0);
    for (const { room, mount, station } of hung) {
      assert.equal(walls.stationOf(room), station);
      const { u, v } = mount.facing;
      const side = sidesOf(walls, room).find(
        ({ step: [dx, dy] }) => dx === -u && dy === -v,
      );
      assert.equal(side?.is, 'wall');
    }
  });

  it('tell the name, the lines about and the ways on in every station', () => {
    const wholly = new Set(
      near.flatMap((room) => walls.stationOf(room)?.name ?? []),
    );
    for (const name of wholly) {
      const said = new Set(
        hung
          .filter(({ station }) => station.name === name)
          .map(({ says }) => says),
      );
      const rooms = near.filter((room) => walls.stationOf(room)?.name === name);
      // One that is mostly past what is looked at may have its boards there.
      if (rooms.length < 60) continue;
      assert.deepEqual([...said].toSorted(), ['map', 'name', 'ways'], name);
    }
  });

  it('hang over either face of every arch, with the name of the station it is into', () => {
    const over = boards.filter((board) => isOverArch(board));
    assert.ok(over.length > 0);
    for (const { room, mount, station } of over) {
      const { u, v } = mount.facing;
      const beyond = stepped(
        room,
        u === 0 ? [0, v < 0 ? 1 : -1] : [u < 0 ? 1 : -1, 0],
      );
      const sides = new Set([walls.stationOf(room), walls.stationOf(beyond)]);
      assert.ok(sides.has(station) && sides.has(null));
    }
    // Each arch has both its rooms among those looked at, but for a few at the edge.
    const inside = over.filter(
      ({ room }) => walls.stationOf(room) !== null,
    ).length;
    assert.ok(Math.abs(2 * inside - over.length) < over.length / 10);
  });

  it('leave the wall of a landing to its poster', () => {
    const [first] = boards;
    assert.ok(first);
    const { n, x, y } = first.room;
    const holed = stationBoardsSeen(
      walls,
      view,
      (room) =>
        room.n === n - 1 && room.x === x / 2n && room.y === y / 2n
          ? { qx: x % 2n === 0n ? 0 : 1, qy: y % 2n === 0n ? 0 : 1 }
          : null,
      [],
    );
    assert.ok(holed.every(({ room }) => room.x !== x || room.y !== y));
    assert.ok(holed.length < boards.length);
  });

  it('leave the middle of a wall to the room’s sign, where that hangs there', () => {
    const [first] = boards;
    assert.ok(first);
    const { room, mount } = first;
    const signed = (by: number) => {
      const at = { u: mount.at.u + by, v: mount.at.v + by };
      return [{ room, sign: { ...mount, at, kind: 'for-sale' as const } }];
    };
    const seen = (by: number) =>
      stationBoardsSeen(walls, view, () => null, signed(by));
    assert.deepEqual(seen(0), boards.slice(1));
    assert.deepEqual(seen(0.34), boards);
  });
});
