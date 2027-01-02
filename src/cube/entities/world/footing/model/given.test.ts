import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { METRO_FLOOR } from '../../metro';
import { cellsFrom, type InRoom, type Room, roomKey } from '../../room';
import {
  CORNER_AT,
  cornerPoint,
  isPast,
  planted,
  roomAround,
  roomsBeside,
  SIDE_MIDDLE,
  turnedCorner,
} from '../../wall';
import { betweenSpots, type Segment } from './convex';
import { BED } from './flight';
import { heightAt, isSunk, mazeBuilt } from './footing';

const rolled = maze(planted);
const { slants, footingOf } = mazeBuilt(rolled);

/** Rooms whose corners a slanted wall gives to a tunnel, and to a station by one, with a station by the one and a tunnel by the other. */
const PATCHES = [
  { x: 264_378n, y: 261_227n },
  { x: 409_955n, y: 438_533n },
  { x: 262_374n, y: 262_305n },
  { x: 202_964n, y: 252_691n },
];
const ACROSS = 24;

/** The rooms of the maze whose `corner` is the metro room `beyond`'s. */
const given = PATCHES.flatMap(({ x, y }) =>
  cellsFrom(
    { x: x - BigInt(ACROSS / 2), y: y - BigInt(ACROSS / 2) },
    ACROSS,
  ).flatMap((cell) => {
    const room: Room = { n: METRO_FLOOR, ...cell };
    return slants
      .cutsOf(room)
      .flatMap(({ corner, beyond }) =>
        beyond === null || rolled.groundOf(beyond) === 'maze'
          ? []
          : [{ room, corner, beyond }],
      );
  }),
);

const CENTRE: InRoom = { u: 0.5, v: 0.5 };
const SHARES = [0.02, 0.1, 0.23, 0.35, 0.5, 0.61, 0.77, 0.9, 0.98];
const spots: InRoom[] = SHARES.flatMap((u) => SHARES.map((v) => ({ u, v })));

/** The point of `to`'s frame that is `at` in that of `from`. */
const seenFrom = (from: Room, { u, v }: InRoom, to: Room): InRoom => ({
  u: u + Number(from.x - to.x),
  v: v + Number(from.y - to.y),
});

/** Whether `at` is on `line`, whose right `low` is on. */
function isEdgeAt({ a, b }: Segment, at: InRoom, low: InRoom): boolean {
  const [east, south] = [b.u - a.u, b.v - a.v];
  const share =
    ((at.u - a.u) * east + (at.v - a.v) * south) / (east ** 2 + south ** 2);
  const on = betweenSpots(a, b, Math.min(1, Math.max(0, share)));
  const isOn = Math.hypot(at.u - on.u, at.v - on.v) < 1e-9;
  return isOn && east * (low.v - a.v) - south * (low.u - a.u) > 0;
}

describe('a corner that a slanted wall gives to the metro', () => {
  it('is as high as the room that has it, and the rest of its square is level', () => {
    const seen = { tunnel: 0, station: 0 };
    for (const { room, corner, beyond } of given) {
      const isTunnels = isSunk(footingOf(beyond));
      seen[isTunnels ? 'tunnel' : 'station'] += 1;
      for (const at of spots)
        assert.equal(
          heightAt(footingOf(room), at),
          isTunnels && isPast(at, corner) ? BED : 0,
          `${roomKey(room)} ${at.u} ${at.v}`,
        );
    }
    assert.ok(seen.tunnel > 0 && seen.station > 0);
  });

  it('has an edge and a ledge wherever the floor beside it is higher or lower', () => {
    const seen = { higher: 0, lower: 0 };
    for (const { room, corner } of given) {
      const point = cornerPoint(room, corner);
      const tip = CORNER_AT[corner];
      for (const [nth, beside] of roomsBeside(room, corner).entries()) {
        const middle =
          SIDE_MIDDLE[nth === 0 ? corner : turnedCorner(corner, 1)];
        for (const share of [0.1, 0.5, 0.9]) {
          const at = betweenSpots(tip, middle, share);
          const [here, there] = [1, -1].map((way) => ({
            u: at.u + way * (CENTRE.u - middle.u) * 1e-6,
            v: at.v + way * (CENTRE.v - middle.v) * 1e-6,
          }));
          assert.ok(here && there);
          const fall =
            heightAt(footingOf(room), here) -
            heightAt(footingOf(beside), seenFrom(room, there, beside));
          if (fall === 0) continue;
          seen[fall < 0 ? 'higher' : 'lower'] += 1;
          const low = fall < 0 ? here : there;
          const around = [1, 2, 3].map((on) =>
            roomAround(point, turnedCorner(corner, on)),
          );
          for (const of of ['edges', 'ledges'] as const)
            assert.equal(
              around.filter((one) =>
                footingOf(one)[of].some((edge) =>
                  isEdgeAt(
                    edge,
                    seenFrom(room, at, one),
                    seenFrom(room, low, one),
                  ),
                ),
              ).length,
              1,
              `${roomKey(room)} ${roomKey(beside)} ${share}`,
            );
        }
      }
    }
    assert.ok(seen.higher > 0 && seen.lower > 0);
  });

  it('has no column in the way where its walls met', () => {
    let stations = 0;
    for (const { room, corner, beyond } of given) {
      if (rolled.groundOf(beyond) !== 'station') continue;
      stations += 1;
      const point = cornerPoint(room, corner);
      assert.ok(slants.isBare(point));
      for (const on of [1, 2, 3]) {
        const own = turnedCorner(corner, on);
        const tip = CORNER_AT[own];
        for (const { a, b } of footingOf(roomAround(point, own)).rails) {
          const middle = betweenSpots(a, b, 0.5);
          assert.ok(
            Math.hypot(middle.u - tip.u, middle.v - tip.v) > 0.1,
            roomKey(room),
          );
        }
      }
    }
    assert.ok(stations > 0);
  });
});
