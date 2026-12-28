import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Location, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';

import { distance, endOf, headingTo, sampled } from '../../course';
import { NOW, staged, standsIn, ticked } from './beings.test-kit';
import { gathered, livesOf, PLACES, placesAt } from './pack.test-kit';

/** Room sides between two bodies that stand, at the least. */
const APART = 0.29;

const leastApart = (bodies: readonly Location[]): number =>
  Math.min(
    ...bodies.flatMap((body, index) =>
      bodies.slice(index + 1).map((other) => distance(body, other)),
    ),
  );

/** The widest arc about `quarry` that none of `bodies` is in, in degrees. */
function widestArc(quarry: Location, bodies: readonly Location[]): number {
  const ways = bodies
    .map((body) => (headingTo(quarry, body) * 180) / Math.PI)
    .toSorted((a, b) => a - b);
  const [first = 0] = ways;
  return Math.max(
    ...ways.map((way, index) => (ways[index + 1] ?? first + 360) - way),
  );
}

/** Each hunts a player of its own, all of whom stand together. */
const byOf = (index: number): string => `player ${index}`;

describe('revenants of several players who stand together', () => {
  it('stand apart from each other, however many', () => {
    for (const room of PLACES) {
      for (const many of [2, 5, 10]) {
        const { stage, now } = gathered(room, many, { byOf });
        const least = leastApart(placesAt(stage, now));
        assert.ok(least > APART, `${many} at ${room.x}: ${least}`);
      }
    }
  });

  it('stand on different sides, three leaving no half of the way round open', () => {
    const arcs = PLACES.map((room) => {
      const { stage, quarry, now } = gathered(room, 3, { byOf });
      return widestArc(quarry, placesAt(stage, now));
    }).toSorted((a, b) => a - b);
    assert.ok((arcs[3] ?? 360) < 180, arcs.join(' '));
    assert.ok((arcs.at(-1) ?? 360) < 270, arcs.join(' '));
  });

  it('back off from a match apart', () => {
    for (const room of PLACES) {
      const { stage, quarry, now } = gathered(room, 3, { byOf });
      stage.match.burns = now + 1000 * MATCH_BURNS_FOR;
      ticked(stage, now, now + 5000);
      const bodies = placesAt(stage, now + 5000);
      assert.ok(leastApart(bodies) > APART);
      assert.ok(widestArc(quarry, bodies) < 300);
    }
  });
});

describe('two alight on the shower floor', () => {
  it('make for different water', () => {
    const [, room] = PLACES;
    assert.ok(room !== undefined);
    const stage = staged();
    for (const beat of [0, 1]) {
      const lit = { room, beat, feet: standsIn(room), by: 'who' };
      stage.beings.ignite(lit, NOW);
    }
    ticked(stage, NOW, NOW + 600_000, () =>
      livesOf(stage).every(({ plan }) => plan.next.do === 'douse'),
    );
    const [one, two] = livesOf(stage).map(({ plan }) =>
      sampled(plan.course, endOf(plan.course)),
    );
    assert.ok(one !== undefined && two !== undefined);
    assert.notEqual(one.room, two.room);
  });
});
