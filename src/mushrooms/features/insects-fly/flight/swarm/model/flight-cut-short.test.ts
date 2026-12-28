import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Point } from '@/scene/shared/lib/plane';

import {
  carriedFrom,
  type Flight,
  flightPoint,
  type Path,
  type Stay,
  wingBeat,
} from '@/mushrooms/entities/insect/index.node-safe';

import { firstFlight, flightAway } from '../../route/index.node-safe';
import { ticked } from './insects';

const kind = 'butterfly' as const;

/** No spotted caps, and nowhere to plant: what the butterfly's legs never read. */
const BARE = { spotted: [], room: [] } as const;

const flier = (phase: number) => ({ phase, flutter: 12, kind });

/** A leg with its stay, flown from one point to another. */
type Flown = Path & Stay;

/** A flight on `before` cut short at `cut` by `after`, as the view flies it. */
type Cut = { before: Flown; after: Flown; cut: number };

function pointAt({ before, after, cut }: Cut, now: number): Point {
  return flightPoint(now < cut ? before : after, now, flier(0));
}

function wingsAt({ before, after, cut }: Cut, now: number): number {
  return wingBeat(now < cut ? before : after, now, { phase: 0, kind });
}

function stepAt(flight: Cut, now: number, frame: number): number {
  const [here, next] = [pointAt(flight, now), pointAt(flight, now + frame)];
  return Math.hypot(next.x - here.x, next.y - here.y);
}

/** Every ms from `from` to `to`. */
const eachMs = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

describe('a leg that cuts a flight short', () => {
  const butterfly = { id: 'b', kind: 'butterfly', seed: 4321 } as const;
  const first = firstFlight(
    butterfly,
    { caps: ['cap'], flowers: [], air: [], crowded: [], ...BARE },
    0,
  );
  const cut = (first.leg.departs + first.leg.arrives) / 2;
  const before: Flown = {
    ...first.leg,
    launch: 0,
    speed: 0,
    drink: 0,
    start: { x: -40, y: 300 },
    end: { x: 200, y: 520 },
  };
  const cuts: Record<string, Flight> = {
    'sent away mid-flight': flightAway({ ...butterfly, ...first }, cut),
    'its cap gone mid-flight':
      ticked(
        { insects: [{ ...butterfly, ...first }], planted: [] },
        { caps: ['other'], flowers: [], air: [], crowded: [], ...BARE },
        cut,
      ).insects[0] ?? first,
  };

  for (const [name, { leg }] of Object.entries(cuts)) {
    const after: Flown = {
      ...leg,
      ...carriedFrom(before, cut),
      start: flightPoint(before, cut, flier(0)),
      end: { x: 480, y: 200 },
    };
    const flight = { before, after, cut };

    it(`flies on without a jump when ${name}`, () => {
      assert.equal(leg.departs, cut);
      assert.equal(after.launch, 1);
      assert.equal(after.speed, 1);
      for (const now of eachMs(cut - 5, cut + 5)) {
        assert.ok(stepAt(flight, now, 1) < 1);
        assert.ok(
          Math.abs(wingsAt(flight, now + 1) - wingsAt(flight, now)) < 0.05,
        );
      }
    });

    it(`does not stop dead when ${name}`, () => {
      assert.ok(stepAt(flight, cut, 16) > stepAt(flight, cut - 16, 16) / 4);
      const beats = eachMs(cut, cut + 200).map((now) => wingsAt(flight, now));
      assert.ok(Math.max(...beats) - Math.min(...beats) > 0.9);
    });
  }
});
