import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shortTurn } from '@/cube/shared/lib/turn';
import {
  type Heading,
  maze,
  mazeDoored,
  planted,
  settingOf,
  traits,
} from '@/cube/entities/world';
import {
  CREATURES,
  homeOf,
  staysOf,
  strollIn,
  strollOf,
} from '@/cube/features/creatures';
import { freePlace, groundIn } from '@/cube/features/decor';

import { type Goer, goingOver } from './goings';
import { gapBetween, movedBy } from './spots';
import { type Threshold, thresholdOf } from './thresholds';

const rolled = maze(planted);
const walls = mazeDoored(rolled);
const rolledTraits = traits(planted.seed);

/** One that goes everywhere on the floor. */
const roams = CREATURES.find(({ name }) => name === 'cat-in-a-mug');
if (roams === undefined) throw new Error('No cat');
const night = {
  night: 3,
  hangsIn: homeOf(rolled, roams, () => false),
  nightLasts: 1651,
};
const asked = strollOf(roams, night);
if (asked === null) throw new Error('No time for a stroll');
const elbows = 0.09;
const gait: Goer = { elbows, speed: 0.05 };

/** The rooms of a night's stroll, each with its floor and the ways in and on. */
const rooms = staysOf(
  roams,
  night,
  await strollIn(planted, rolled, asked),
).flatMap(({ room, enters, leaves }) => {
  if (enters === null || leaves === null) return [];
  const setting = settingOf(walls, rolledTraits, room, null);
  return [
    {
      floor: groundIn(setting, { tall: 0.22 }),
      from: thresholdOf(enters, true),
      to: thresholdOf(leaves, false),
    },
  ];
});

const alongside = ({ yaw }: Heading, { inwards }: Threshold): number =>
  Math.cos(yaw) * inwards.u + Math.sin(yaw) * inwards.v;

describe('going through a room', () => {
  it('is tried in enough of them', () => {
    assert.ok(rooms.length >= 30, `${rooms.length}`);
  });

  it('goes straight in at one side and out at the other', () => {
    for (const { floor, from, to } of rooms) {
      const { at } = goingOver(floor, [from, to], gait, 24);
      const [first, last] = [at(0), at(24)];
      assert.ok(gapBetween(first, from.on) < 1e-6);
      assert.ok(gapBetween(last, to.on) < 1e-6);
      assert.ok(alongside(first, from) > 0.95);
      assert.ok(alongside(last, to) < -0.95);
    }
  });

  it('keeps clear of everything that stands there', () => {
    for (const { floor, from, to } of rooms) {
      const { at } = goingOver(floor, [from, to], gait, 24);
      for (let t = 0; t <= 24; t += 0.25) {
        const place = at(t);
        const isInside =
          Math.min(gapBetween(place, from.on), gapBetween(place, to.on)) > 0.1;
        if (isInside) assert.ok(floor.clearAt(place) > 0.05);
      }
    }
  });

  it('is never anywhere it could not have got to', () => {
    for (const lasts of [16, 24, 90]) {
      for (const { floor, from, to } of rooms) {
        const { at } = goingOver(floor, [from, to], gait, lasts);
        let last = at(0);
        for (let t = 0.05; t <= lasts; t += 0.05) {
          const next = at(t);
          assert.ok(gapBetween(last, next) < 0.05 * 5 * gait.speed);
          assert.ok(Math.abs(shortTurn(next.yaw - last.yaw)) < 0.25);
          last = next;
        }
      }
    }
  });
});

describe('going to a place in a room', () => {
  it('ends there, looking the way it is to', () => {
    for (const [nth, { floor, from }] of rooms.entries()) {
      const place = freePlace(
        floor,
        from.inside,
        { elbows, roomy: 0.12 },
        (nth * 0.618) % 1,
      );
      assert.ok(floor.clearAt(place) > 0.06);
      const spot = { at: { ...place, yaw: nth }, via: place };
      const { at } = goingOver(floor, [from, spot], gait, 60);
      const last = at(60);
      assert.ok(gapBetween(last, place) < 1e-6);
      assert.ok(Math.abs(shortTurn(last.yaw - nth)) < 1e-6);
    }
  });

  it('never turns in an instant, however near the door the place is', () => {
    let quickest = 0;
    for (const { floor, from, to } of rooms.slice(0, 6)) {
      for (const threshold of [from, to]) {
        for (const off of [0.01, 0.03, 0.1]) {
          for (let way = 0.1; way < 2 * Math.PI; way += 0.5) {
            const place = movedBy(threshold.inside, off, way);
            // The way it looks there is no part of where it turns to that.
            const at = { ...place, yaw: way * 2 };
            const spot = { at, via: { ...place, yaw: way * 3 } };
            const ends =
              threshold === from
                ? ([from, spot] as const)
                : ([spot, to] as const);
            const going = goingOver(floor, ends, gait, 30);
            let last = going.at(0);
            for (let t = 0.05; t <= 30; t += 0.05) {
              const next = going.at(t);
              quickest = Math.max(
                quickest,
                Math.abs(shortTurn(next.yaw - last.yaw)),
              );
              assert.ok(gapBetween(last, next) < 0.05 * 5 * gait.speed);
              last = next;
            }
          }
        }
      }
    }
    assert.ok(quickest < 0.25, `${quickest}`);
  });
});
