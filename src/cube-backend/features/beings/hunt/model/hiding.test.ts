import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Location, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import { HALF_LOOK } from '@/cube/shared/lib/body';
import { positiveTurn, shortTurn } from '@/cube/shared/lib/turn';
import { roomAt, roomKey, seenFrom } from '@/cube/entities/world';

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
  fidgeted,
  NOW,
  revenantAt,
  senses,
  staged,
  standsIn,
  ticked,
} from './beings.test-kit';
import {
  gathered,
  HOUR,
  livesOf,
  packAbout,
  PLACES,
  placesAt,
} from './pack.test-kit';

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

/** Which of four sides `heading` is nearest to pointing at. */
const quarterOf = (heading: number): number =>
  Math.round(positiveTurn(heading) / (Math.PI / 2)) % 4;

/** The rooms within `most` rooms of walking from `room`, without going through `barred`, by key, and how many each is off. */
function onFoot(
  room: string,
  most: number,
  ...barred: string[]
): Map<string, number> {
  const rings = [
    ...outward(senses, roomAt(room), (key) => barred.includes(key)).take(most),
  ];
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

/** Five gathered about each of `PLACES`, once for every case that has them. */
const fives = PLACES.map((room) => gathered(room, 5));

/** Those of `fives`, each free to go on: taken up again from their rows, as after a restart. */
const fivesGoingOn = () =>
  fives.map(({ stage, ...rest }) => ({
    ...rest,
    stage: staged(structuredClone(livesOf(stage))),
  }));

const everywhere = (): boolean => true;

/** Of looks at five that come to hide about one of `PLACES`, the share where two have a room of their ways in common. */
function crossed(mayCross: boolean): number {
  const looks = PLACES.flatMap((room) => {
    const quarry = standsIn(room, 0.55, 0.45);
    const pack = packAbout(room, quarry, 5, () => 'who');
    const stage = staged(pack, everywhere, everywhere, mayCross);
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

describe('several revenants of one player', () => {
  it('stand each in a room of its own, no two in one look', () => {
    const shown: number[] = [];
    const [one, , , other] = PLACES;
    assert.ok(one !== undefined && other !== undefined);
    const packs = [
      ...PLACES.flatMap((room) =>
        [false, true].map((isOwn) => gathered(room, 2, { isOwn })),
      ),
      ...fives,
      // Ten want more rooms than five and nothing else, so two places do.
      gathered(one, 10, { isOwn: true }),
      gathered(other, 10),
    ];
    for (const { stage, quarry, now } of packs) {
      const bodies = placesAt(stage, now);
      const isOwn = stage.owned.has(quarry.room);
      const what = `${bodies.length} at ${quarry.room}, own ${isOwn}`;
      const rooms = new Set(bodies.map((body) => body.room));
      shown.push(shownTo(quarry, bodies).length);
      assert.ok(leastTurn(quarry, bodies) >= HALF_LOOK, what);
      assert.equal(rooms.size, bodies.length, what);
      assert.ok(!isOwn || !rooms.has(quarry.room), what);
    }
    // Hiding is no bar to standing all about: more than one side has its own.
    const about = shown.filter((count) => count > 1).length;
    assert.ok(about > 0.5 * shown.length, shown.join(' '));
  });

  it('leave no free room out of sight that is nearer on foot', () => {
    for (const { stage, quarry, now } of fives) {
      const near = onFoot(quarry.room, 8);
      const taken = new Set(placesAt(stage, now).map((body) => body.room));
      const free = [...near].filter(
        ([other]) => !taken.has(other) && !seenBy(quarry).has(other),
      );
      for (const { hides, plan } of livesOf(stage)) {
        const at = sampled(plan.course, now).room;
        const off = near.get(at) ?? Infinity;
        const reached = onFoot(at, 40, quarry.room);
        const nearer = free.filter(
          ([other, its]) => hides && its < off && reached.has(other),
        );
        assert.deepEqual(nearer, [], `${off} off ${quarry.room}`);
      }
    }
  });

  it('go the long way round, seen or not, for one to stand on each side of them', () => {
    const [x, y] = [307_736n, 355_009n];
    const quarry = standsIn({ n: 20, x, y }, 0.53, 0.45);
    // The rooms about a crossroad but for the one behind, 28 rooms' walk away.
    const from: Array<[bigint, bigint]> = [
      [0n, -1n],
      [-1n, 0n],
      [1n, 0n],
      [-1n, -2n],
      [1n, -2n],
    ];
    const pack = from.map(([east, south], index) =>
      revenantAt(
        standsIn({ n: 20, x: x + east, y: y + south }),
        quarry,
        `being ${index}`,
      ),
    );
    const stage = staged(pack);
    const { now } = ticked(stage, NOW, NOW + 180_000);
    const quarters = placesAt(stage, now)
      .filter((body) => distance(body, quarry) < 1.5)
      .map((body) => quarterOf(headingTo(quarry, body)));
    assert.deepEqual(new Set(quarters), new Set([0, 1, 2, 3]));
  });

  it('keep off each other’s ways but where they may cross', () => {
    const [apart, together] = [crossed(false), crossed(true)];
    assert.ok(apart < 0.02, `${apart}`);
    assert.ok(together > 5 * apart && together > 0.1, `${together}`);
  });

  it('hide on while the one that shows itself backs off from a match', () => {
    for (const { stage, quarry, now } of fivesGoingOn()) {
      stage.match.burns = now + 1000 * MATCH_BURNS_FOR;
      fidgeted(stage, quarry, now, now + 8000);
      assert.equal(stage.deaths.length, 0);
      const bodies = placesAt(stage, now + 8000);
      assert.ok(leastTurn(quarry, bodies) >= HALF_LOOK, quarry.room);
    }
  });

  it('are startled where the player comes upon one, and then lunge', () => {
    for (const { stage, now } of fivesGoingOn()) {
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
    const [five] = fivesGoingOn();
    assert.ok(five !== undefined);
    const { stage, quarry, now } = five;
    const step = { ...quarry, u: quarry.u + 0.05 };
    stage.beings.whereabouts('who', step, now + 1000, false);
    ticked(stage, now + 1000, now + 20_000);
    assert.equal(stage.deaths.length, 1);
    assert.equal(stage.beings.isHunted('who'), false);
    assert.equal(stage.beings.sins('who'), 4);
  });
});
