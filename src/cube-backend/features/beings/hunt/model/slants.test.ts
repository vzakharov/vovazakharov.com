import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Location } from '@/cube/shared/backend-protocol';
import {
  type Corner,
  CORNER_AT,
  type Cut,
  gapsOf,
  type InRoomOf,
  isPast,
  type Room,
  roomAt,
  roomBeyond,
  roomKey,
  stepped,
  STEPS,
  turnedCorner,
} from '@/cube/entities/world';
import { standing as wallsStanding } from '@/cube/entities/world/index.test-only';

import {
  amongBought,
  closeBy,
  grounded,
  runsFor,
  sampled,
  spotsIn,
  stepsFrom,
} from '../../course';
import {
  fidgeted,
  NOW,
  revenantAt,
  senses,
  type Stage,
  staged,
  standsIn,
} from './beings.test-kit';

/** Rooms of a floor with doors on it, in its middle. */
const ROOMS: Room[] = Array.from({ length: 900 }, (_, at) => ({
  n: 13,
  x: 2000n + BigInt(at % 30),
  y: 2000n + BigInt(Math.floor(at / 30)),
}));

/** Every corner of those rooms a slanted wall runs across. */
const CUTS: Array<InRoomOf & { cut: Cut }> = ROOMS.flatMap((room) =>
  senses.walls.slants.cutsOf(room).map((cut) => ({ room, cut })),
);

/** A place `far` of the way from a room's middle to its `corner`. */
const towards = (room: Room, corner: Corner, far: number): Location => {
  const { u, v } = CORNER_AT[corner];
  const from = (w: number) => 0.5 + (w - 0.5) * far;
  return standsIn(room, from(u), from(v));
};

type Line = readonly [readonly [number, number], readonly [number, number]];

/** Which side of `line` the point is on, and how far off, times the line's length. */
const sideOf = ([[ax, ay], [bx, by]]: Line, [x, y]: Line[0]): number =>
  (bx - ax) * (y - ay) - (by - ay) * (x - ax);

const isCrossing = (one: Line, other: Line): boolean =>
  sideOf(one, other[0]) * sideOf(one, other[1]) < 0 &&
  sideOf(other, one[0]) * sideOf(other, one[1]) < 0;

/** Whether a wall stands between two places a room or less apart. */
function isWalled(from: Location, to: Location): boolean {
  const [here, there] = [roomAt(from.room), roomAt(to.room)];
  const line: Line = [
    [from.u, from.v],
    [Number(there.x - here.x) + to.u, Number(there.y - here.y) + to.v],
  ];
  return wallsStanding(senses.walls, here, 1).some((wall) =>
    isCrossing(line, wall),
  );
}

/** Fails if the one being of `stage` goes through a wall while its quarry fidgets at `at` till it has them. */
function had(stage: Stage, at: Location, seconds: number): void {
  let was = stage.shown.get('one')?.pose;
  fidgeted(stage, at, NOW, NOW + 1000 * seconds, () => {
    const now = stage.shown.get('one')?.pose;
    if (was !== undefined && now !== undefined) {
      assert.ok(!isWalled(was, now), `through a wall in ${was.room}`);
    }
    was = now;
    return stage.deaths.length > 0;
  });
  assert.equal(stage.deaths.length, 1, `safe in ${at.room}`);
}

describe('a revenant among slanted walls', () => {
  it('has whoever stands in a corner that went to the room beside it, by way of that room', () => {
    const opened = CUTS.filter(({ cut }) => cut.beyond !== null).slice(0, 12);
    assert.equal(opened.length, 12);
    for (const { room, cut } of opened) {
      const quarry = towards(room, cut.corner, 0.8);
      assert.equal(grounded(senses, quarry).room, roomKey(cut.beyond ?? room));
      const near = stepsFrom(senses, cut.beyond ?? room).find(
        ({ hasLeaf }) => !hasLeaf,
      );
      assert.ok(near !== undefined);
      had(staged([revenantAt(standsIn(roomBeyond(near)), quarry)]), quarry, 60);
    }
  });

  it('spares whoever stands in such a corner that is their own room’s, bought before the room across it', () => {
    const opened = CUTS.filter(({ cut }) => cut.beyond !== null).slice(0, 12);
    for (const { room, cut } of opened) {
      const taker = roomKey(cut.beyond ?? room);
      const own = [cut.corner, turnedCorner(cut.corner, 1)]
        .map((side) => stepped(room, STEPS[side]))
        .find((beside) => roomKey(beside) !== taker);
      assert.ok(own !== undefined);
      const quarry = towards(room, cut.corner, 0.8);
      const hunted = [revenantAt(standsIn(cut.beyond ?? room), quarry)];
      const knows = amongBought(senses, (key) =>
        key === roomKey(own) ? 1 : Infinity,
      );
      const stage = staged(hunted, undefined, undefined, false, knows);
      stage.owned.add(roomKey(own));
      fidgeted(stage, quarry, NOW, NOW + 30_000);
      assert.equal(stage.deaths.length, 0, `had in ${quarry.room}`);
    }
  });

  it('goes straight for whoever is across a gap one left in a wall, and through no wall', () => {
    const gait = { sidesPerSecond: 1, berth: 0.5 };
    const spots = [0.1, 0.3, 0.7, 0.9].flatMap((u) =>
      [0.1, 0.3, 0.7, 0.9].map((v) => ({ u, v })),
    );
    let [clear, walled] = [0, 0];
    for (const room of ROOMS.slice(0, 300)) {
      const open = new Set(
        stepsFrom(senses, room).map((step) => roomKey(roomBeyond(step))),
      );
      const across = gapsOf(senses.walls, { room, corner: null })
        .filter(({ into }) => into.corner === null)
        .map(({ into }) => into.room)
        .filter((into) => !open.has(roomKey(into)));
      for (const into of across) {
        for (const from of spotsIn(senses, room, spots)) {
          for (const to of spotsIn(senses, into, spots)) {
            const at = standsIn(room, from.u, from.v);
            const quarry = standsIn(into, to.u, to.v);
            const isIn = closeBy(senses, at, quarry, gait, NOW)?.isInRoom;
            if (isWalled(at, quarry)) {
              walled += 1;
              assert.notEqual(isIn, true, `through a wall of ${at.room}`);
            } else if (isIn === true) clear += 1;
          }
        }
      }
    }
    assert.ok(clear > 100 && walled > 100, `${clear} clear, ${walled} walled`);
  });

  it('comes at such a corner round the end of the wall there, from wherever it is near', () => {
    const gait = { sidesPerSecond: 1, berth: 0.5 };
    const spots = [0.1, 0.35, 0.65, 0.9].flatMap((u) =>
      [0.1, 0.35, 0.65, 0.9].map((v) => ({ u, v })),
    );
    const opened = CUTS.filter(({ cut }) => cut.beyond !== null);
    let walks = 0;
    for (const { room, cut } of opened) {
      const taker = cut.beyond ?? room;
      const beside = stepsFrom(senses, taker)
        .filter(({ hasLeaf }) => !hasLeaf)
        .map((step) => roomBeyond(step));
      const quarry = towards(room, cut.corner, 0.7);
      for (const from of [taker, ...beside]) {
        for (const { u, v } of spotsIn(senses, from, spots)) {
          const at = standsIn(from, u, v);
          const course = closeBy(senses, at, quarry, gait, NOW)?.course;
          if (course === undefined) continue;
          walks += 1;
          let was = at;
          for (let t = 0; t < runsFor(course) + 0.05; t += 0.05) {
            const now = sampled(course, NOW + 1000 * t);
            assert.ok(!isWalled(was, now), `through a wall in ${was.room}`);
            was = now;
          }
        }
      }
    }
    assert.ok(walks > 100, `${walks} walks`);
  });

  it('stands at no spot past one', () => {
    for (const { room, cut } of CUTS) {
      const corners = ([0, 1, 2, 3] as const).map((corner) =>
        towards(room, corner, 0.7),
      );
      const free = spotsIn(senses, room, corners);
      assert.ok(free.length < corners.length);
      assert.ok(free.every((spot) => !isPast(spot, cut.corner)));
    }
  });
});
