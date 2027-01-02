import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { METRE } from '@/cube/shared/lib/room-shape';
import {
  crossingAt,
  doorsOpen,
  maze,
  planted,
  platformAlong,
  type Spot,
  trainsAt,
  type Vec3,
} from '@/cube/entities/world';
import { serviceBy } from '@/cube/entities/world/index.test-only';

import { coachOf, NOSE_AT } from '../../carriages';
import { isInSight } from './sightline';
import { type HalfSeen, trainSeen } from './train-seen';

const rolled = maze(planted);
const service = serviceBy(rolled);
const fitted = coachOf(service.look);

const BEGUN = 1_800_000_000_000;

/** Both trains of a line every so often over an hour, as an eye by the line's first point has them. */
function* seen(everyMs: number) {
  const { at: from } = crossingAt(service.line, 0);
  for (let ms = 0; ms < 3_600_000; ms += everyMs)
    for (const nth of [0, 1] as const) {
      const at = (epochMs: number) =>
        trainsAt(service, rolled.sideOf, epochMs)[nth];
      const train = at(BEGUN + ms);
      const along = platformAlong(service.line, train.along);
      const shade: Vec3 = [1, 1, 1];
      const platform = along && { along, shade };
      yield {
        train,
        from,
        now: trainSeen(service, train, fitted, platform, from),
        next: trainSeen(service, at(BEGUN + ms + 100), fitted, platform, from),
      };
    }
}

/** Where a place in a half's frame is, `ahead` and to the `right` of its carriage's middle in metres. */
const placeIn = (
  { coachAt, toward }: HalfSeen,
  ahead: number,
  right: number,
): Spot => [
  coachAt[0] + (toward[0] * ahead - toward[1] * right) * METRE,
  coachAt[2] + (toward[1] * ahead + toward[0] * right) * METRE,
];

const apart = (a: Spot, b: Spot): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1]) / METRE;

describe('a train as an eye has it', () => {
  it('is its carriages one behind the other, a cab at either end', () => {
    for (const { now } of seen(47_000)) {
      const { halves, livery } = now;
      assert.equal(halves.length, 2 * livery.carriages);
      assert.equal(halves.filter(({ hasCab }) => hasCab).length, 2);
      const ends = halves.filter(({ hasCab }) => !hasCab);
      for (const half of ends) {
        const nearest = ends
          .filter((other) => other.coachAt !== half.coachAt)
          .map((other) =>
            apart(placeIn(half, NOSE_AT, 0), placeIn(other, NOSE_AT, 0)),
          );
        assert.ok(Math.min(...nearest) < 0.5, String(Math.min(...nearest)));
      }
    }
  });

  it('goes where the cab that leads and its headlamps look', () => {
    for (const { now, next, train } of seen(13_000)) {
      if (train.speed < 0.5) continue;
      const leading = now.halves.findIndex(({ leads }) => leads === 1);
      const [here, there] = [now.halves[leading], next.halves[leading]];
      assert.ok(here !== undefined && there !== undefined && here.hasCab);
      const gone = [
        there.coachAt[0] - here.coachAt[0],
        there.coachAt[2] - here.coachAt[2],
      ];
      const { along, from } = now.light.beam;
      const length = Math.hypot(...gone);
      for (const way of [here.toward, [along[0], along[2]] as const]) {
        const share =
          ((gone[0] ?? 0) * way[0] + (gone[1] ?? 0) * way[1]) / length;
        assert.ok(share > 0.98, String(share));
      }
      assert.ok(apart([from[0], from[2]], placeIn(here, NOSE_AT, 0)) < 0.1);
    }
  });

  it('opens its doors onto the platform beside it, and no others', () => {
    let opened = 0;
    for (const { now, train, from } of seen(3000)) {
      const open = doorsOpen(train);
      const { at, way } = crossingAt(service.line, train.along);
      for (const half of now.halves)
        for (const [nth, right] of [-1, 1].entries()) {
          const [x, y] = placeIn(half, 2.25, right * 2);
          const [dx, dy] = [x + from[0] - at[0], y + from[1] - at[1]];
          // A platform is outside of its track, past it from the line's middle.
          const isPlatform = Math.abs(dy * way[0] - dx * way[1]) / METRE > 3;
          assert.equal(half.ajar[nth], isPlatform ? open : 0);
          if (open === 1 && isPlatform) opened += 1;
        }
    }
    assert.ok(opened > 20);
  });

  it('shows itself to whoever stands in the beam of its headlamps', () => {
    for (const { now, train } of seen(13_000)) {
      const { line } = service;
      const { along, heading } = train;
      const { at: by } = crossingAt(line, along);
      const reach = Math.floor(now.light.beam.reach * METRE) - 2;
      for (let ahead = 2; ahead < Math.min(reach, 24); ahead += 3) {
        const on = crossingAt(line, along + heading * ahead).at;
        const looking = { line, along, toward: heading, by };
        assert.ok(isInSight(looking, on, 120), `${ahead} of ${reach}`);
      }
    }
  });
});
