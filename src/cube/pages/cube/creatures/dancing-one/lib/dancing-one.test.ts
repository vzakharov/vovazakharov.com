import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT, WALL_HALF } from '@/cube/shared/lib/room-shape';
import {
  maze,
  mazeDoored,
  planted,
  type Quad,
  restroomsFrom,
  roomAt,
  settingOf,
  traits,
} from '@/cube/entities/world';
import { CLIMBS, CREATURES } from '@/cube/features/creatures';
import { furnish, pinSpotIn } from '@/cube/features/decor';
<<<<<<< HEAD
import { CREATURES, type Happening } from '@/cube/features/happenings';
=======
import type { Happening } from '@/cube/features/happenings';
>>>>>>> origin/creatures

import { bodyQuads, FULL_SIZE, onBody } from './body';
import { dancingOne, homeBy, played, programme } from './dancing-one';
import { asOne } from './once';
import type { Pair } from './pose';

const creature = CREATURES.find(({ name }) => name === 'dancing-one');
if (creature === undefined) throw new Error('It was never made');
const { climbTakes } = creature;
const rolled = maze(planted);
const [restroom] = restroomsFrom(rolled, roomAt(creature.restroom), 1);
if (restroom === undefined) throw new Error('It has no restroom');
const { room } = restroom;
const setting = settingOf(mazeDoored(rolled), traits(planted.seed), room, null);
const spot = pinSpotIn(setting);
if (spot === null) throw new Error('Nowhere to pin it');

/** As long as a night of its restroom is, in seconds, and which one. */
const LASTS = 2627;
const NIGHT = 227_554;
const DAWNS = 1_798_300_000;

const seen = (since: number): Happening => {
  const left = LASTS - since;
  return dancingOne({
    creature,
    night: NIGHT,
    sinceDusk: since,
    untilDawn: left,
    climbedFor: Math.min(since, left, climbTakes),
    setting,
    spot,
    epochMs: 1000 * (DAWNS - left),
  });
};

const home = homeBy(spot);
const out = LASTS - 2 * climbTakes;
const at = (t: number) => played({ sec: t, outOf: out }, NIGHT, home);

/** The instants from `from` to `to`, `every` so many seconds. */
const times = (from: number, to: number, every: number): number[] =>
  Array.from(
    { length: Math.floor((to - from) / every) },
    (_, nth) => from + nth * every,
  );

const reachOf = ({ corners }: Quad, axis: 0 | 1 | 2) => {
  const parts = corners.map((corner) => corner[axis]);
  return [Math.min(...parts), Math.max(...parts)] as const;
};

/** Where what of both of them would show a jump is. */
const pointsOf = ({ body, feet }: Pair) => [
  onBody(body, [440, 700]),
  onBody(body, [900, 560]),
  onBody(body, [420, 1600]),
  [feet.u, feet.up, feet.v],
  [
    0.05 * Math.cos(feet.yaw),
    0.0004 * feet.leftAside,
    0.05 * Math.sin(feet.yaw),
  ],
  [0.0004 * feet.rightAhead, 0.0004 * feet.rightUp, 0.0004 * feet.rightAside],
];

describe('the dancing one', async () => {
  await it('stays between its restroom’s walls, its floor and its ceiling all night', () => {
    for (const since of times(0, LASTS, 1.7)) {
      for (const quad of seen(since).quads) {
        const [[west, east], [low, high], [north, south]] = [
          reachOf(quad, 0),
          reachOf(quad, 1),
          reachOf(quad, 2),
        ];
        const told = `${String(since)}: ${JSON.stringify(quad.corners)}`;
        assert.ok(west > WALL_HALF && east < 1 - WALL_HALF, told);
        assert.ok(north > WALL_HALF && south < 1 - WALL_HALF, told);
        assert.ok(low > -0.008 && high < CEILING_HEIGHT, told);
      }
    }
  });

  await it('keeps its big half clear of all that stands in the room', () => {
    const boxes = furnish(setting, [])
      .map((quad) => [reachOf(quad, 0), reachOf(quad, 1), reachOf(quad, 2)])
      // The drain lies in the floor, which is danced on.
      .filter(([, up]) => up !== undefined && up[1] > 0.01);
    for (const t of times(0, out, 2.3)) {
      const { body } = at(t);
      const quads = bodyQuads(room, body, FULL_SIZE, 0);
      const spans = ([0, 1, 2] as const).map((axis) => {
        const reaches = quads.map((quad) => reachOf(quad, axis));
        return [
          Math.min(...reaches.map(([least]) => least)),
          Math.max(...reaches.map(([, most]) => most)),
        ] as const;
      });
      const near = boxes.filter((box) =>
        box.every(
          ([least, most], axis) =>
            least < (spans[axis]?.[1] ?? 0) + 0.002 &&
            most > (spans[axis]?.[0] ?? 0) - 0.002,
        ),
      );
      for (const quad of quads) {
        for (const corner of quad.corners) {
          const isInside = near.some((box) =>
            box.every(
              ([least, most], axis) =>
                (corner[axis] ?? 0) > least - 0.002 &&
                (corner[axis] ?? 0) < most + 0.002,
            ),
          );
          assert.ok(!isInside, `${String(t)}: ${JSON.stringify(corner)}`);
        }
      }
    }
  });

  await it('moves without a jump, from one thing it does to the next', () => {
    const every = 0.05;
    let before = pointsOf(at(0));
    for (const t of times(every, out, every)) {
      const now = pointsOf(at(t));
      for (const [nth, point] of now.entries()) {
        const last = before[nth] ?? point;
        const far = Math.hypot(
          ...point.map((part, axis) => part - (last[axis] ?? 0)),
        );
        assert.ok(far < 0.035, `${String(t)}: point ${String(nth)}, ${far}`);
      }
      before = now;
    }
  });

  await it('comes out where it then stands, and goes in from where it was left', () => {
    for (const [climbing, stood] of [
      [climbTakes - 1e-4, climbTakes],
      [LASTS - climbTakes + 1e-4, LASTS - climbTakes],
    ] as const) {
      const [a, b] = [seen(climbing).quads, seen(stood).quads];
      assert.equal(a.length, b.length);
      for (const [nth, { corners }] of a.entries()) {
        const flat = b[nth]?.corners.flat() ?? [];
        for (const [i, part] of corners.flat().entries())
          assert.ok(Math.abs(part - (flat[i] ?? 9)) < 1e-3);
      }
    }
  });

  await it('is heard alike on every frame of a step, and at every step anew', () => {
    const heard = new Map<string, number[]>();
    for (const since of times(climbTakes, 500, 0.1)) {
      const now = DAWNS - (LASTS - since);
      for (const { cue, sinceEpoch } of seen(since).sounds) {
        const age = now - sinceEpoch;
        assert.ok(age > -0.02 && age < 0.65, String(age));
        const key = `${cue}/${String(sinceEpoch)}`;
        heard.set(key, [...(heard.get(key) ?? []), since]);
      }
    }
    assert.ok(heard.size > 200);
    const steps = [...heard.keys()]
      .filter((key) => key.startsWith('knock/'))
      .map((key) => Number(key.slice(6)))
      .toSorted((a, b) => a - b);
    for (const [nth, step] of steps.entries()) {
      const next = steps[nth + 1];
      if (next !== undefined) assert.ok(next - step > 0.05);
    }
  });

  await it('dances as one once a night, and never does a thing twice running', () => {
    for (let night = 0; night < 200; night += 1) {
      for (const count of [10, 28, 31]) {
        const numbers = programme(night, count);
        assert.equal(numbers.length, count);
        assert.equal(numbers.filter((number) => number === asOne).length, 1);
        assert.ok(numbers.every((number, nth) => number !== numbers[nth + 1]));
      }
    }
  });
});
