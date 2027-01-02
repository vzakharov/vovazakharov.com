import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Spot } from '../../line';
import { maze } from '../../maze';
import { METRO_FLOOR } from '../../metro';
import {
  cellsFrom,
  type InRoom,
  type Room,
  roomKey,
  stepped,
  STEPS,
} from '../../room';
import {
  CORNER_AT,
  cornerPoint,
  CORNERS,
  doorSides,
  DOORWAY_CLEAR,
  mazeDoored,
  opens,
  roomAround,
} from '../../wall';
import { stripAlong, TRACK } from './brink';
import {
  betweenSpots,
  type Convex,
  convexSides,
  type Segment,
  shared,
} from './convex';
import { BED, offSide, shapeOf } from './flight';
import { footings, heightAt, isLevel, LEVEL_FLOOR } from './footing';

const WORLD = { seed: '20261114', maze: 7 };
/** A station of two lines, with a platform's end on each side of it, and the floor's first rooms. */
const PATCHES = [
  { x: 262_340n, y: 262_180n },
  { x: 0n, y: 0n },
];
const ACROSS = 72;

const rolled = maze(WORLD);
const walls = mazeDoored(rolled);
const footingOf = footings(rolled, walls);

const rooms: Room[] = PATCHES.flatMap((corner) =>
  cellsFrom(corner, ACROSS).map((cell) => ({ n: METRO_FLOOR, ...cell })),
);
const ALONG = [0.02, 0.1, 0.23, 0.35, 0.5, 0.61, 0.77, 0.9, 0.98];

function areaOf(shape: Convex): number {
  let area = 0;
  for (const { a, b } of convexSides(shape))
    area += (a.u * b.v - a.v * b.u) / 2;
  return area;
}

const roomBy = ([x, y]: Spot): Room => ({
  n: METRO_FLOOR,
  x: BigInt(Math.floor(x)),
  y: BigInt(Math.floor(y)),
});

const isOver = ({ a, b }: Segment, at: InRoom): boolean => {
  const long = Math.hypot(b.u - a.u, b.v - a.v);
  const on =
    ((at.u - a.u) * (b.u - a.u) + (at.v - a.v) * (b.v - a.v)) / long ** 2;
  const by = betweenSpots(a, b, Math.min(1, Math.max(0, on)));
  return Math.hypot(at.u - by.u, at.v - by.v) < 1e-6;
};

describe('the footing of a room', () => {
  it('is level wherever the metro is not, and in its halls', () => {
    let [level, halls] = [0, 0];
    for (const room of rooms) {
      const ground = rolled.groundOf(room);
      if (ground === 'maze') {
        level += 1;
        assert.equal(footingOf(room), LEVEL_FLOOR);
      }
      if (ground === 'station' && isLevel(footingOf(room))) halls += 1;
      if (ground === 'tunnel' || ground === 'niche')
        assert.ok(!isLevel(footingOf(room)));
    }
    assert.ok(level > 0 && halls > 0);
  });

  it('covers the whole of it, once', () => {
    for (const room of rooms) {
      const { raised, sunk } = footingOf(room);
      let all = 0;
      for (const shape of [...raised, ...sunk]) all += areaOf(shape);
      assert.ok(Math.abs(all - 1) < 1e-6, `${roomKey(room)}: ${all}`);
    }
  });

  it('keeps every pit clear of the walls', () => {
    for (const room of rooms) {
      if (rolled.groundOf(room) !== 'station') continue;
      for (const side of CORNERS) {
        if (opens(walls, room, STEPS[side])) continue;
        for (const along of ALONG) {
          const at = heightAt(footingOf(room), offSide(side, along, 0.1));
          assert.equal(at, 0, roomKey(room));
        }
      }
    }
  });

  it('is as high on both sides of an open border, or has an edge there', () => {
    let edges = 0;
    for (const room of rooms) {
      const footing = footingOf(room);
      for (const side of CORNERS) {
        if (!opens(walls, room, STEPS[side])) continue;
        const beyond = footingOf(stepped(room, STEPS[side]));
        const back = ([2, 3, 0, 1] as const)[side];
        for (const along of ALONG) {
          const here = offSide(side, along, 1e-7);
          const there = offSide(back, along, 1e-7);
          const fall = heightAt(footing, here) - heightAt(beyond, there);
          if (Math.abs(fall) < 1e-4) continue;
          edges += 1;
          const [low, at] =
            fall < 0
              ? [footing, offSide(side, along, 0)]
              : [beyond, offSide(back, along, 0)];
          assert.ok(
            low.edges.some((edge) => isOver(edge, at)),
            `${roomKey(room)} ${side} ${along}`,
          );
        }
      }
    }
    assert.ok(edges > 0);
  });

  it('has steps behind every door down there, and none in the way of others', () => {
    let doors = 0;
    for (const room of rooms) {
      const ground = rolled.groundOf(room);
      if (ground !== 'tunnel' && ground !== 'niche') continue;
      const { flights } = footingOf(room);
      for (const [side, hasDoor] of doorSides(walls, room).entries()) {
        if (!hasDoor) continue;
        doors += 1;
        const flight = flights.find((one) => one.side === side);
        assert.ok(flight !== undefined && flight.landing > 0);
        const { from, to } = DOORWAY_CLEAR;
        // A hand's breadth from either jamb, nearer than a body's middle comes.
        for (const along of [from + 0.02, (from + to) / 2, to - 0.02])
          assert.equal(
            heightAt(footingOf(room), offSide(flight.side, along, 0.01)),
            0,
            `${roomKey(room)} ${side} ${along}`,
          );
      }
      for (const [nth, one] of flights.entries())
        for (const other of flights.slice(nth + 1))
          if (!(one.isShared && other.isShared))
            assert.equal(shared(shapeOf(one), shapeOf(other)), null);
    }
    assert.ok(doors > 0);
  });

  it('keeps the steps behind a door off the tracks', () => {
    for (const room of rooms) {
      const sleepers = rolled
        .spansBy(room)
        .map((span) =>
          stripAlong(span, room, [
            -TRACK.off - TRACK.half,
            TRACK.off + TRACK.half,
          ]),
        );
      for (const flight of footingOf(room).flights)
        if (flight.landing > 0)
          for (const strip of sleepers)
            assert.equal(shared(shapeOf(flight), strip), null, roomKey(room));
    }
  });

  it('has steps up to a platform by every tunnel out of it', () => {
    const steps = rooms.flatMap((room) =>
      footingOf(room)
        .flights.filter(({ landing }) => landing === 0)
        .map(({ side }) => {
          const beyond = stepped(room, STEPS[side]);
          assert.equal(rolled.groundOf(beyond), 'station');
          return [Number(room.x) + 0.5, Number(room.y) + 0.5] as const;
        }),
    );
    const inPatch = new Set(rooms.map((room) => roomKey(room)));
    const mouths = rooms
      .filter(({ x, y }) => x % 16n === 0n && y % 16n === 0n)
      .flatMap((room) => rolled.spansBy(room))
      .filter(({ from, to }) => {
        const [a, b] = [roomBy(from.at), roomBy(to.at)];
        return (
          inPatch.has(roomKey(a)) &&
          inPatch.has(roomKey(b)) &&
          (rolled.groundOf(a) === 'station') !==
            (rolled.groundOf(b) === 'station')
        );
      });
    assert.ok(mouths.length > 0);
    for (const { from } of mouths) {
      const near = steps.filter(
        ([x, y]) => Math.hypot(x - from.at[0], y - from.at[1]) < 2.5,
      );
      assert.ok(near.length > 0, `${from.at.join(',')}: ${near.length}`);
    }
  });

  it('has no column where one would stand on a bed, whichever room is asked', () => {
    let cleared = 0;
    for (const room of rooms) {
      const { clear } = footingOf(room);
      for (const corner of CORNERS) {
        const point = cornerPoint(room, corner);
        const around = CORNERS.map((own) => ({
          own,
          one: roomAround(point, own),
        }));
        for (const { own, one } of around)
          assert.equal(footingOf(one).clear[own], clear[corner], roomKey(one));
        const isFree = around.every(({ own, one }) =>
          opens(walls, one, STEPS[own]),
        );
        if (clear[corner]) {
          cleared += 1;
          assert.ok(isFree, 'a wall ends on it');
        } else if (isFree) {
          for (const { own, one } of around)
            assert.equal(heightAt(footingOf(one), CORNER_AT[own]), 0);
        }
      }
    }
    assert.ok(cleared > 0);
  });

  it('goes down steps without a jump', () => {
    for (const room of rooms) {
      const footing = footingOf(room);
      for (const { side, at: along, landing } of footing.flights) {
        const at = (out: number): number =>
          heightAt(footing, offSide(side, along + 0.1, out));
        assert.ok(Math.abs(at(landing)) < 1e-9);
        assert.ok(Math.abs(at(landing + 0.2079) - BED) < 1e-3);
      }
    }
  });
});
