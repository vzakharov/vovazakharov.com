import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Location, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import { HALF_LOOK } from '@/cube/shared/lib/body';
import { shortTurn } from '@/cube/shared/lib/turn';
import {
  type Facing,
  farSideOf,
  fromOtherSide,
  portalsNear,
  type Room,
  roomAt,
  roomBeyond,
  roomKey,
  seenFrom,
} from '@/cube/entities/world';

import {
  distance,
  endOf,
  headingTo,
  type Life,
  LUNGE,
  outward,
  sampled,
} from '../../course';
import {
  avengerAt,
  fidgeted,
  NOW,
  senses,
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

/** `many` that hunt `quarry` from rooms about theirs, each one's player `byOf` its number. */
const packAbout = (
  { n, x, y }: Room,
  quarry: Location,
  many: number,
  byOf: (index: number) => string,
) =>
  Array.from({ length: many }, (_, index) => {
    const [east, south] = [
      ((index * 7 + 2) % 9) - 4,
      ((index * 5 + 7) % 9) - 4,
    ];
    const from = { n, x: x + BigInt(east), y: y + BigInt(south) };
    return {
      ...avengerAt(standsIn(from), quarry, `being ${index}`),
      by: byOf(index),
    };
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

/** `many` come to a stand about whoever stands in `room`, and when: all theirs, but for what `byOf` says. */
function gathered(
  room: Room,
  many: number,
  { isOwn = false, byOf = (_: number): string => 'who' } = {},
) {
  const quarry = standsIn(room, 0.55, 0.45);
  const stage = staged(packAbout(room, quarry, many, byOf));
  if (isOwn) stage.owned.add(quarry.room);
  const { now } = ticked(stage, NOW, NOW + HOUR, () => areStanding(stage));
  assert.ok(areStanding(stage), `${many} never came to rest by ${quarry.room}`);
  return { stage, quarry, now };
}

/** The portal `life` is on its way to, by its wall. */
const portalOf = ({ plan: { next } }: Life): string | null =>
  next.do === 'through' ? `${next.door.room} ${next.door.isEast}` : null;

/** Milliseconds between two beings through one portal, at the least. */
const FOLLOWS_MS = 2900;

/** Whether any two of `moments` are that far apart. */
const areOneByOne = (moments: readonly number[]): boolean =>
  moments
    .toSorted((a, b) => a - b)
    .every((at, index, all) => at - (all[index - 1] ?? 0) >= FOLLOWS_MS);

/** The portals the beings make for before `until` holds, asserting that no two ever go through one together. */
function followed(stage: Stage, until: () => boolean): Set<string> {
  const made = new Set<string>();
  ticked(stage, NOW, NOW + 24 * HOUR, () => {
    const bound = Map.groupBy(livesOf(stage), (life) => portalOf(life));
    bound.delete(null);
    for (const [door, lives] of bound) {
      if (door !== null) made.add(door);
      const goes = lives.map(({ plan: { course } }) => endOf(course));
      assert.ok(areOneByOne(goes), `${door} at ${goes.join(', ')}`);
    }
    return until();
  });
  assert.ok(until(), 'never got there');
  return made;
}

/** The rooms whoever is at `quarry` sees into from somewhere in theirs, by key. */
const seenBy = ({ room }: Location): Set<string> =>
  new Set(
    seenFrom(roomAt(room), 24, senses.walls).map((other) => roomKey(other)),
  );

/** Those of `bodies` that whoever is at `quarry` has in sight from somewhere in their room. */
function shownTo(quarry: Location, bodies: readonly Location[]): Location[] {
  const seen = seenBy(quarry);
  return bodies.filter(({ room }) => seen.has(room));
}

/** The rooms within `most` rooms of walking from `room`, without going through `barred`, by key, and how many each is off. */
function onFoot(
  room: string,
  most: number,
  ...barred: string[]
): Map<string, number> {
  const rings = [...outward(senses, roomAt(room), barred).take(most)];
  return new Map(
    rings.flatMap((ring, off) =>
      ring.map((met): [string, number] => [roomKey(met.room), off]),
    ),
  );
}

/** The rooms `life` comes through after `now`, but for the one it is in. */
function ahead({ plan: { course } }: Life, now: number): string[] {
  const seconds = Math.max(0, Math.min(HOUR, endOf(course) - now)) / 1000;
  const rooms = Array.from(
    { length: Math.min(400, Math.ceil(5 * seconds)) },
    (_, step) => sampled(course, now + 200 * (step + 1)).room,
  );
  const here = sampled(course, now).room;
  return [...new Set(rooms)].filter((room) => room !== here);
}

const everywhere = (): boolean => true;

/** The share of looks at five that come to hide from whoever stands in one of `PLACES` that find two with a room of their ways in common. */
function crossed(isApart: boolean): number {
  const looks = PLACES.flatMap((room) => {
    const quarry = standsIn(room, 0.55, 0.45);
    const pack = packAbout(room, quarry, 5, () => 'who');
    const stage = staged(pack, everywhere, everywhere, isApart);
    return Array.from({ length: 80 }, (_, second) => {
      const now = NOW + 1000 * second;
      ticked(stage, now, now + 1000);
      const ways = livesOf(stage)
        .filter(({ hides }) => hides)
        .flatMap((life) => ahead(life, now + 1000));
      return new Set(ways).size < ways.length;
    });
  });
  return looks.filter(Boolean).length / looks.length;
}

/** The least turn of an eye at `quarry` from one of those it has in sight to another, in radians. */
function leastTurn(quarry: Location, bodies: readonly Location[]): number {
  const ways = shownTo(quarry, bodies).map((body) => headingTo(quarry, body));
  return Math.min(
    ...ways.flatMap((way, index) =>
      ways.slice(index + 1).map((other) => Math.abs(shortTurn(way - other))),
    ),
  );
}

/** Each hunts a player of its own, all of whom stand together. */
const byOf = (index: number): string => `player ${index}`;

describe('avengers of several players who stand together', () => {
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

describe('several avengers of one player', () => {
  it('stand each in a room of its own, no two in one look', () => {
    const shown: number[] = [];
    for (const room of PLACES) {
      for (const many of [2, 5, 10]) {
        for (const isOwn of [false, true]) {
          const { stage, quarry, now } = gathered(room, many, { isOwn });
          const bodies = placesAt(stage, now);
          const what = `${many} at ${quarry.room}, own ${isOwn}`;
          const rooms = new Set(bodies.map((body) => body.room));
          shown.push(shownTo(quarry, bodies).length);
          assert.ok(leastTurn(quarry, bodies) >= HALF_LOOK, what);
          assert.equal(rooms.size, many, what);
          assert.ok(!isOwn || !rooms.has(quarry.room), what);
        }
      }
    }
    // Hiding is no bar to standing all about: more than one side has its own.
    const about = shown.filter((count) => count > 1).length;
    assert.ok(about > 0.5 * shown.length, shown.join(' '));
  });

  it('leave no free room out of sight that is nearer on foot', () => {
    for (const room of PLACES) {
      const { stage, quarry, now } = gathered(room, 5);
      const near = onFoot(quarry.room, 8);
      const taken = new Set(placesAt(stage, now).map((body) => body.room));
      const free = [...near].filter(
        ([other]) => !taken.has(other) && !seenBy(quarry).has(other),
      );
      for (const { hides, plan } of livesOf(stage)) {
        const at = sampled(plan.course, now).room;
        const off = near.get(at) ?? Infinity;
        const reached = onFoot(at, 20, quarry.room);
        const nearer = free.filter(
          ([other, its]) => hides && its < off && reached.has(other),
        );
        assert.deepEqual(nearer, [], `${off} off ${quarry.room}`);
      }
    }
  });

  it('keep off each other’s ways where they are to, and only there', () => {
    const [apart, together] = [crossed(true), crossed(false)];
    assert.ok(apart < 0.02, `${apart}`);
    assert.ok(together > 5 * apart && together > 0.1, `${together}`);
  });

  it('hide on while the one that shows itself backs off from a match', () => {
    for (const room of PLACES) {
      const { stage, quarry, now } = gathered(room, 5);
      stage.match.burns = now + 1000 * MATCH_BURNS_FOR;
      fidgeted(stage, quarry, now, now + 8000);
      assert.equal(stage.deaths.length, 0);
      const bodies = placesAt(stage, now + 8000);
      assert.ok(leastTurn(quarry, bodies) >= HALF_LOOK, quarry.room);
    }
  });

  it('are startled where the player comes upon one, and then lunge', () => {
    for (const room of PLACES) {
      const { stage, now } = gathered(room, 4);
      const hider = livesOf(stage).find(({ hides }) => hides);
      assert.ok(hider !== undefined);
      const found = sampled(hider.plan.course, now);
      const beside = { ...found, u: found.u + 0.3 };
      const died = fidgeted(stage, beside, now, now + 20_000);
      assert.equal(stage.deaths.length, 1);
      assert.ok(died - now > 1000 * LUNGE.startles, `${died - now} ms`);
      assert.ok(died - now < 4000, `${died - now} ms`);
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

  it('is nobody else’s till it is through, burning or hunting, whoever lit them, and all get where they go', () => {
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

  it('brings all of a player’s avengers after them, one by one, by the portal they took', () => {
    const door = portalsNear(senses.rolled, room, 40)
      .map((wall): Facing => ({ ...wall, toward: 1 }))
      .find((facing) => farSideOf(facing, NOW) !== null);
    assert.ok(door !== undefined);
    const { stage, now } = gathered(roomBeyond(fromOtherSide(door)), 5);
    const far = farSideOf(door, now);
    assert.ok(far !== null && far.n !== door.n);
    stage.beings.whereabouts('who', standsIn(roomBeyond(far)), now, false);
    const came = new Map<string, number>();
    const out = `${roomKey(far)} ${far.isEast}`;
    ticked(stage, now, now + 60_000, () => {
      for (const { id, behind, plan } of livesOf(stage))
        if (`${behind?.room} ${behind?.isEast}` === out)
          came.set(id, came.get(id) ?? plan.course.starts);
      return came.size === 5;
    });
    assert.equal(came.size, 5);
    assert.ok(areOneByOne([...came.values()]));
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
