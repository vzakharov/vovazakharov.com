import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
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
import { CREATURES } from '@/cube/features/happenings';
=======
>>>>>>> origin/creatures

import type { NightScene } from '../../../scene';
import { CAT_PENS, MUG_PENS } from '../../figure';
import { COMING_TAKES, nightOf } from '../../night';
import { catInAMug } from './cat-in-a-mug';

const LASTS = 1651.3;
const NIGHTS = [0, 1, 7, 362_046];

const creature = CREATURES.find(({ name }) => name === 'cat-in-a-mug');
if (creature === undefined) throw new Error('No cat in a mug');
const rolled = maze(planted);
const [restroom] = restroomsFrom(rolled, roomAt(creature.restroom), 1);
if (restroom === undefined) throw new Error('No restroom');
const setting = settingOf(
  mazeDoored(rolled),
  traits(planted.seed),
  restroom.room,
  null,
);
const spot = pinSpotIn(setting);
if (spot === null) throw new Error('Nowhere to pin one');

const sceneAt = (night: number, since: number): NightScene => {
  const left = LASTS - since;
  return {
    creature,
    night,
    sinceDusk: since,
    untilDawn: left,
    climbedFor: Math.min(since, left, creature.climbTakes),
    epochMs: 1_798_190_400_000 + 1000 * since,
    setting,
    spot,
  };
};

/** Its own faces, the water left out. */
const PENS = new Set([
  CAT_PENS.fill,
  CAT_PENS.ink,
  MUG_PENS.fill,
  MUG_PENS.ink,
]);
const itsOwn = (night: number, since: number): Quad[] =>
  catInAMug(sceneAt(night, since)).quads.filter(
    ({ paint }) => paint !== undefined && PENS.has(paint),
  );

type Box = { least: number[]; most: number[] };
const boxOf = (quads: readonly Quad[]): Box => {
  const along = (axis: 0 | 1 | 2) =>
    quads.flatMap(({ corners }) => corners.map((corner) => corner[axis]));
  const all = [along(0), along(1), along(2)];
  return {
    least: all.map((values) => Math.min(...values)),
    most: all.map((values) => Math.max(...values)),
  };
};

const seconds = (from: number, to: number, every: number): number[] =>
  Array.from(
    { length: Math.floor((to - from) / every) },
    (_, nth) => from + nth * every,
  );

/** The faces of the room's fixtures as boxes, what lies in the floor left out. */
const FIXTURES = furnish(setting, [])
  .map((quad) => boxOf([quad]))
  .filter(({ most }) => (most[1] ?? 0) > 0.01);
const SPARE = 0.002;

/** Whether two boxes share more than their edges. */
const isWithin = ({ least, most }: Box, box: Box): boolean =>
  [0, 1, 2].every(
    (axis) =>
      (least[axis] ?? 0) < (box.most[axis] ?? 0) - SPARE &&
      (most[axis] ?? 0) > (box.least[axis] ?? 0) + SPARE,
  );

/** Whether it is as high as a tap's knob, which its hand is on at the basin. */
const isKnob = ({ least }: Box): boolean => (least[1] ?? 0) > 0.188;

await describe('the cat in a mug', async () => {
  await it('spends every night without a gap, however long it is', () => {
    for (const night of NIGHTS) {
      for (const lasts of [900, LASTS, 2880]) {
        const stretches = nightOf(night, lasts);
        let now = COMING_TAKES;
        for (const { from, to } of stretches) {
          assert.ok(Math.abs(from - now) < 1e-6);
          assert.ok(to > from);
          now = to;
        }
        assert.ok(Math.abs(now - (lasts - COMING_TAKES)) < 1e-6);
      }
    }
  });

  await it('is never full where it would spill: it goes home empty, and fills only what it empties', () => {
    for (const night of NIGHTS) {
      let brimful = 0;
      for (const {
        does,
        brimful: [before, after],
      } of nightOf(night, LASTS)) {
        assert.equal(before, brimful);
        if (does === 'fill') assert.deepEqual([before, after], [0, 1]);
        brimful = after;
      }
      assert.equal(brimful, 0);
    }
  });

  await it('does several things, and no two of these nights alike', () => {
    const told = NIGHTS.map((night) =>
      nightOf(night, LASTS)
        .filter(({ does }) => does !== 'walk')
        .map(({ does }) => does),
    );
    for (const doings of told) assert.ok(new Set(doings).size >= 6);
    assert.equal(new Set(told.map(String)).size, NIGHTS.length);
  });

  await it('stays between the walls, on the floor and under the ceiling', () => {
    for (const since of seconds(1, LASTS, 3.1)) {
      const { least, most } = boxOf(itsOwn(362_046, since));
      const [west, low, north] = least;
      const [east, high, south] = most;
      assert.ok(west !== undefined && west > 0.011, `${String(since)} west`);
      assert.ok(north !== undefined && north > 0.012, `${String(since)} north`);
      assert.ok(east !== undefined && east < 0.92, `${String(since)} east`);
      assert.ok(south !== undefined && south < 0.988, `${String(since)} south`);
      assert.ok(low !== undefined && low > -0.0025, `${String(since)} low`);
      assert.ok(high !== undefined && high < CEILING_HEIGHT);
    }
  });

  await it('walks clear of all there is in the room', () => {
    for (const since of [
      ...seconds(creature.climbTakes, COMING_TAKES, 0.31),
      ...seconds(COMING_TAKES, LASTS - creature.climbTakes, 2.3),
    ]) {
      const own = itsOwn(362_046, since);
      const whole = boxOf(own);
      const near = FIXTURES.filter((box) => isWithin(whole, box));
      if (near.length === 0) continue;
      const night = nightOf(362_046, LASTS);
      const now = night.findLast(({ from }) => since >= from)?.does;
      const faces = own.map((quad) => boxOf([quad]));
      assert.ok(
        !near.some(
          (box) =>
            !(now === 'fill' && isKnob(box)) &&
            faces.some((face) => isWithin(face, box)),
        ),
        `${String(now)} at ${String(since)}`,
      );
    }
  });

  await it('moves without a jump', () => {
    const [night, step] = [362_046, 0.05];
    for (const since of seconds(0.5, LASTS - 1, 1.37)) {
      const [a, b] = [itsOwn(night, since), itsOwn(night, since + step)];
      if (a.length !== b.length) continue;
      let farthest = 0;
      for (const [nth, { corners }] of a.entries()) {
        for (const [at, from] of corners.entries()) {
          const to = b[nth]?.corners[at];
          if (to === undefined) continue;
          farthest = Math.max(
            farthest,
            Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]),
          );
        }
      }
      // The quickest there is: a wet cat shaking itself.
      assert.ok(farthest < 0.05, `${String(farthest)} at ${String(since)}`);
    }
  });

  await it('names the same second on every frame of a sound', () => {
    const heard = new Map<string, Set<number>>();
    for (const since of seconds(COMING_TAKES, LASTS / 2, 0.21)) {
      const { sounds } = catInAMug(sceneAt(0, since));
      for (const { cue, sinceEpoch } of sounds) {
        const key = `${cue} ${String(Math.round(sinceEpoch))}`;
        heard.set(key, (heard.get(key) ?? new Set()).add(sinceEpoch));
      }
    }
    assert.ok(heard.size > 8);
    for (const seconds_ of heard.values()) assert.equal(seconds_.size, 1);
  });
});
