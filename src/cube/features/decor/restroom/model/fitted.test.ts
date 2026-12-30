import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type InRoom,
  maze,
  mazeDoored,
  planted,
  type Quad,
  restroomsFrom,
  roomKey,
  type Setting,
  settingOf,
  traits,
  type Vec3,
  type WallMounted,
} from '@/cube/entities/world';

import type { Before } from '../config/sinks';
import { type Fitted, fittedIn } from './fitted';
import { pinSpotIn, restroomThings } from './restroom';

const rolled = maze(planted);
const walls = mazeDoored(rolled);
const found = traits(planted.seed);

/** What a test looks at in a restroom: what is told of it, and what is drawn there. */
type Restroom = { fitted: Fitted; setting: Setting; quads: Quad[] };

const restrooms: Restroom[] = [7, 20, 27, 58].flatMap((n) =>
  restroomsFrom(rolled, { n, x: 0n, y: 0n }, 25).map(({ room }) => {
    const setting = settingOf(walls, found, room, null);
    const fitted = fittedIn(setting);
    if (fitted === null) throw new Error('No restroom');
    const quads = restroomThings(setting).flatMap((thing) => thing.quads);
    return { fitted, setting, quads };
  }),
);

const spotBefore = (
  { at, facing }: WallMounted,
  { offWall, highUp }: Before,
): Vec3 => [at.u + facing.u * offWall, highUp, at.v + facing.v * offWall];

/** How far the nearest corner of anything drawn is from `point`. */
const nearestTo = (quads: readonly Quad[], point: Vec3): number =>
  Math.min(
    ...quads.flatMap(({ corners }) =>
      corners.map((corner) =>
        Math.hypot(...corner.map((part, axis) => part - (point[axis] ?? 0))),
      ),
    ),
  );

/** How high whatever is drawn right about a point of the floor reaches. */
const highestAt = (quads: readonly Quad[], { u, v }: InRoom): number =>
  Math.max(
    0,
    ...quads
      .flatMap(({ corners }) => corners)
      .filter(([x, , z]) => Math.hypot(x - u, z - v) < 0.03)
      .map(([, y]) => y),
  );

describe('what there is to use in a restroom', () => {
  it('has a tap, a spout and a dryer where they are drawn', () => {
    for (const { fitted, quads } of restrooms) {
      assert.ok(fitted.basins.length > 0);
      const { basins, dryer } = fitted;
      const told = [
        ...basins.flatMap((basin) => [
          spotBefore(basin, basin.tap),
          spotBefore(basin, basin.spout),
        ]),
        ...(dryer === null ? [] : [spotBefore(dryer, dryer)]),
      ];
      for (const point of told) {
        const off = nearestTo(quads, point);
        assert.ok(off < 0.009, `${String(off)} off ${String(point)}`);
      }
    }
    assert.ok(restrooms.some(({ fitted }) => fitted.dryer === null));
    assert.ok(restrooms.some(({ fitted }) => fitted.dryer !== null));
  });

  it('has the drain in the floor before the sinks', () => {
    for (const { fitted, setting } of restrooms) {
      const drain = restroomThings(setting).find(
        ({ thing }) => thing === 'drain',
      );
      assert.ok(drain);
      const { u, v } = fitted.drain.at;
      assert.ok(nearestTo(drain.quads, [u, 0, v]) < 0.03);
    }
  });

  it('has a way into every stall but the one a drawing hangs in, and a pan by the drawing', () => {
    for (const { fitted, setting, quads } of restrooms) {
      const { stalls, stallsDeep, pan } = fitted;
      assert.ok(stalls.length > 0);
      const pin = pinSpotIn(setting);
      assert.ok(pin !== null);
      const { at, facing } = pin;
      for (const door of stalls) {
        const [east, south] = [door.at.u - at.u, door.at.v - at.v];
        const out = east * facing.u + south * facing.v;
        assert.ok(Math.abs(out - stallsDeep) < 1e-9);
        const aside = Math.hypot(east, south);
        assert.ok(aside > stallsDeep + 1e-3, 'its own stall');
      }
      const [x, , z] = spotBefore(pan, { offWall: 0.08, highUp: 0 });
      const high = highestAt(quads, { u: x, v: z });
      assert.ok(high > 0.05, `${roomKey(setting.room)}: ${String(high)} high`);
    }
  });

  it('is nothing in any other room', () => {
    const [{ setting } = assert.fail()] = restrooms;
    assert.equal(fittedIn({ ...setting, isRestroom: false }), null);
  });
});
