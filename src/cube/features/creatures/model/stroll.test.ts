import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isLevel,
  maze,
  mazeBuilt,
  METRO_FLOOR,
  opens,
  planted,
  restroomIn,
  restroomSomewhere,
  type Room,
  roomBefore,
  roomBeyond,
  roomKey,
  roomsTo,
  stepped,
  STEPS,
} from '@/cube/entities/world';

import { type StrollAsked, strolledBy, strollIn } from './stroll';

const rolled = maze(planted);
const walls = mazeBuilt(rolled);
const NONE: ReadonlySet<string> = new Set();

const homeOn = (n: number): Room => {
  const middle = { across: 2n ** 63n, down: 2n ** 62n };
  const found = restroomSomewhere(rolled, n, middle);
  if (found === null) throw new Error(`No restroom on floor ${n}`);
  return found.room;
};

const stepBetween = (from: Room, to: Room) =>
  STEPS.find((step) => roomKey(stepped(from, step)) === roomKey(to));

/** Three walkers, of a cat's pace, a dancer's and an insect's. */
const SPEEDS = [0.055, 0.1, 0.2];

const asked = (n: number, speed: number, night: number): StrollAsked => ({
  name: 'somebody',
  hangsIn: homeOn(n),
  night,
  outFor: 500 + 400 * (night % 4),
  speed,
  stays: { from: 10, to: 60 },
});

/** The rooms of the errands `night` has, in turn. */
const errandsIn = (night: StrollAsked): string =>
  strolledBy(rolled, night, NONE)
    .filter(({ isErrand }) => isErrand)
    .map(({ room }) => roomKey(room))
    .join(' ');

/** The most rooms `night` goes through to get to an errand, that one counted. */
function mostThrough(night: StrollAsked): number {
  let [most, through] = [0, 0];
  for (const { isErrand } of strolledBy(rolled, night, NONE)) {
    through += 1;
    if (!isErrand) continue;
    most = Math.max(most, through);
    through = 0;
  }
  return most;
}

describe('a stroll', () => {
  const nights = [12, 40].flatMap((n) =>
    SPEEDS.flatMap((speed) => [0, 1, 2].map((night) => asked(n, speed, night))),
  );

  it('goes out of home and back to it through walls that open, never through one', () => {
    for (const night of nights) {
      const visits = strolledBy(rolled, night, NONE);
      assert.ok(visits.length > 1, 'it never left');
      let at = night.hangsIn;
      for (const { room, enters, leaves } of visits) {
        assert.equal(roomKey(roomBefore(enters)), roomKey(at));
        assert.equal(roomKey(roomBeyond(enters)), roomKey(room));
        assert.equal(roomKey(roomBefore(leaves)), roomKey(room));
        const step = stepBetween(at, room);
        assert.ok(step, 'no neighbour');
        assert.ok(enters.hasLeaf || opens(walls, at, step));
        at = room;
      }
      const end = visits.at(-1);
      assert.ok(end);
      assert.equal(roomKey(roomBeyond(end.leaves)), roomKey(night.hangsIn));
    }
  });

  it('fills its time without a gap, no room crossed faster than it goes', () => {
    for (const night of nights) {
      const visits = strolledBy(rolled, night, NONE);
      let now = 0;
      for (const { from, to, isErrand } of visits) {
        assert.equal(from, now);
        const crossing = 1 / night.speed + (isErrand ? 10 : 0);
        assert.ok(to - from >= crossing - 1e-6, `${to - from} s`);
        now = to;
      }
      assert.equal(now, night.outFor);
    }
  });

  it('goes elsewhere every night, and the same way whoever asks', () => {
    const seen = Array.from({ length: 8 }, (_, night) =>
      errandsIn(asked(20, 0.1, night)),
    );
    assert.equal(new Set(seen).size, seen.length);
    assert.equal(errandsIn(asked(20, 0.1, 3)), seen[3]);
  });

  it('goes round a room that is barred', () => {
    const night = asked(12, 0.2, 1);
    const [first, ...rest] = strolledBy(rolled, night, NONE);
    assert.ok(first);
    const errand = rest.find(({ isErrand }) => isErrand);
    assert.ok(errand);
    const barred = new Set([roomKey(errand.room)]);
    const visits = strolledBy(rolled, night, barred);
    assert.ok(visits.length > 1);
    assert.ok(visits.every(({ room }) => !barred.has(roomKey(room))));
    // Home has one way out, so with that barred there is nowhere to go.
    const shut = new Set([roomKey(first.room)]);
    assert.deepEqual(strolledBy(rolled, night, shut), []);
  });

  it('keeps off the tracks, and still goes out near them', () => {
    const hangsIn = { n: METRO_FLOOR, x: 276_786n, y: 197_204n };
    assert.ok(restroomIn(rolled, hangsIn));
    const tunnel = { ...hangsIn, x: 276_787n, y: 197_202n };
    assert.ok(roomsTo(rolled, hangsIn, tunnel, 3) <= 3);
    assert.ok(!isLevel(walls.footingOf(tunnel)));
    for (const night of Array.from({ length: 4 }).keys()) {
      const near = { ...asked(METRO_FLOOR, 0.2, night), hangsIn };
      const visits = strolledBy(rolled, near, NONE);
      assert.ok(visits.length > 1, 'it never left');
      assert.ok(visits.every(({ room }) => isLevel(walls.footingOf(room))));
    }
  });

  it('goes through no more rooms to the next errand than it says', () => {
    const far = { ...asked(20, 0.2, 3), outFor: 2400 };
    assert.ok(mostThrough(far) > 3);
    const near = mostThrough({ ...far, withinRooms: 3 });
    assert.ok(near > 0 && near <= 3);
  });

  it('is home all night where there is no time to go anywhere', () => {
    const night = { ...asked(20, 0.055, 0), outFor: 30 };
    assert.deepEqual(strolledBy(rolled, night, NONE), []);
  });

  it('is what it is without a hole on its way', async () => {
    const night = asked(20, 0.1, 5);
    assert.deepEqual(
      await strollIn(planted, rolled, night),
      strolledBy(rolled, night, NONE),
    );
  });
});
