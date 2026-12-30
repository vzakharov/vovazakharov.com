import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shortTurn } from '@/cube/shared/lib/turn';
import { themeOf } from '@/cube/entities/theme';
import {
  type Heading,
  type InRoom,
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
import { equipped } from '@/cube/features/decor';

import { floorOf } from './floor';
import { type Goer, goingOver } from './goings';
import { freePlace } from './reach';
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
  const { quads } = equipped(setting, themeOf(room.n));
  return [
    {
      floor: floorOf({ setting, quads, tall: 0.22 }),
      from: thresholdOf(enters, true),
      to: thresholdOf(leaves, false),
    },
  ];
});

const apart = (a: InRoom, b: InRoom): number =>
  Math.hypot(b.u - a.u, b.v - a.v);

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
      assert.ok(apart(first, from.on) < 1e-6);
      assert.ok(apart(last, to.on) < 1e-6);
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
          Math.min(apart(place, from.on), apart(place, to.on)) > 0.1;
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
          assert.ok(apart(last, next) < 0.05 * 5 * gait.speed);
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
      assert.ok(apart(last, place) < 1e-6);
      assert.ok(Math.abs(shortTurn(last.yaw - nth)) < 1e-6);
    }
  });
});
