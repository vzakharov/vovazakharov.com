import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Location, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import type { Room } from '@/cube/entities/world';

import { distance, endOf, headingTo, type Life, sampled } from '../../course';
import {
  avengerAt,
  NOW,
  type Stage,
  staged,
  standsIn,
  ticked,
} from './beings.test-kit';

const HOUR = 3_600_000;

/** Room sides between two bodies that stand, at the least. */
const APART = 0.29;

/** Rooms of the shower floor somebody stands in. */
const PLACES: Room[] = [1n, 2n, 5n, 8n, 13n, 20n].map((at) => ({
  n: 13,
  x: 500n + at * 37n,
  y: 900n + at * 53n,
}));

/** `many` that hunt `quarry` from rooms about theirs. */
const packAbout = ({ n, x, y }: Room, quarry: Location, many: number) =>
  Array.from({ length: many }, (_, index) => {
    const [east, south] = [
      ((index * 7 + 2) % 9) - 4,
      ((index * 5 + 7) % 9) - 4,
    ];
    const from = { n, x: x + BigInt(east), y: y + BigInt(south) };
    return avengerAt(standsIn(from), quarry, `being ${index}`);
  });

const livesOf = ({ rows }: Stage): Life[] => [...rows.values()];

const placesAt = (stage: Stage, now: number): Location[] =>
  livesOf(stage).map(({ plan }) => sampled(plan.course, now));

/** Whether all stand, to go on at the first step of their quarry. */
const areStanding = (stage: Stage): boolean =>
  livesOf(stage).every(
    ({ plan: { course } }) => endOf(course) - course.starts > HOUR,
  );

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

/** `many` come to a stand about whoever stands in `room`, and when. */
function gathered(room: Room, many: number, isOwn = false) {
  const quarry = standsIn(room, 0.55, 0.45);
  const stage = staged(packAbout(room, quarry, many));
  if (isOwn) stage.owned.add(quarry.room);
  const { now } = ticked(stage, NOW, NOW + HOUR, () => areStanding(stage));
  assert.ok(areStanding(stage), `${many} never came to rest by ${quarry.room}`);
  return { stage, quarry, now };
}

/** The portal `life` is on its way to, by its wall. */
const portalOf = ({ plan: { next } }: Life): string | null =>
  next.do === 'through' ? `${next.door.room} ${next.door.isEast}` : null;

/** The portals the beings make for before `until` holds, asserting that no two ever make for one. */
function followed(stage: Stage, until: () => boolean): Set<string> {
  const made = new Set<string>();
  ticked(stage, NOW, NOW + 24 * HOUR, () => {
    const doors = livesOf(stage).flatMap((life) => portalOf(life) ?? []);
    assert.equal(new Set(doors).size, doors.length, doors.join(', '));
    for (const door of doors) made.add(door);
    return until();
  });
  assert.ok(until(), 'never got there');
  return made;
}

describe('several avengers of one player', () => {
  it('stand apart from each other, however many', () => {
    for (const room of PLACES) {
      for (const many of [2, 5, 10]) {
        const { stage, now } = gathered(room, many);
        const least = leastApart(placesAt(stage, now));
        assert.ok(least > APART, `${many} at ${room.x}: ${least}`);
      }
    }
  });

  it('stand on different sides, three leaving no half of the way round open', () => {
    const arcs = PLACES.map((room) => {
      const { stage, quarry, now } = gathered(room, 3);
      return widestArc(quarry, placesAt(stage, now));
    }).toSorted((a, b) => a - b);
    assert.ok((arcs[3] ?? 360) < 180, arcs.join(' '));
    assert.ok((arcs.at(-1) ?? 360) < 270, arcs.join(' '));
  });

  it('wait outside a room of the player’s own, none in another', () => {
    for (const room of PLACES) {
      const { stage, quarry, now } = gathered(room, 4, true);
      const bodies = placesAt(stage, now);
      assert.ok(leastApart(bodies) > APART);
      assert.ok(bodies.every((body) => body.room !== quarry.room));
    }
  });

  it('back off from a match apart, and none has the player while it burns', () => {
    for (const room of PLACES) {
      const { stage, quarry, now } = gathered(room, 3);
      stage.match.burns = now + 1000 * MATCH_BURNS_FOR;
      ticked(stage, now, now + 5000);
      const bodies = placesAt(stage, now + 5000);
      assert.equal(stage.deaths.length, 0);
      assert.ok(leastApart(bodies) > APART);
      assert.ok(widestArc(quarry, bodies) < 300);
    }
  });

  it('are over with the player together, and wander off', () => {
    const [room] = PLACES;
    assert.ok(room !== undefined);
    const { stage, quarry, now } = gathered(room, 5);
    const step = { ...quarry, u: quarry.u + 0.05 };
    stage.beings.whereabouts('who', step, now + 1000, false);
    ticked(stage, now + 1000, now + 20_000);
    assert.equal(stage.deaths.length, 1);
    assert.equal(stage.beings.isHunted('who'), false);
    assert.equal(stage.beings.sins('who'), 4);
  });
});

describe('a portal one is on its way to', () => {
  const room = { n: 20, x: 300_000n, y: 200_000n };

  it('is nobody else’s, burning or hunting, whoever lit them, and all get where they go', () => {
    const quarry = standsIn({ ...room, n: 27 });
    const hunting = ['one', 'two', 'three'].map((id) =>
      avengerAt(standsIn(room), quarry, id),
    );
    const stage = staged(
      [
        ...hunting,
        { ...avengerAt(standsIn(room), quarry, 'four'), by: 'other' },
      ],
      () => false,
    );
    for (const beat of [0, 1]) {
      const lit = { room, beat, feet: standsIn(room), by: 'other' };
      stage.beings.ignite(lit, NOW);
    }
    const made = followed(stage, () => areStanding(stage));
    assert.ok(made.size > 3);
  });
});

describe('two alight on the shower floor', () => {
  it('make for different water', () => {
    const [room] = PLACES;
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
