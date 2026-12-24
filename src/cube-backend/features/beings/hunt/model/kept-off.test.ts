import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Location, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import { WALK_SPEED } from '@/cube/shared/lib/body';
import { type Room, roomAt, roomBeyond, roomKey } from '@/cube/entities/world';

import {
  distance,
  firstOf,
  headingTo,
  type Passing,
  route,
  sampled,
  threaded,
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
  WORD,
} from './beings.test-kit';

const MIDDLE = { u: 0.5, v: 0.5 };
const BURNS = 1000 * MATCH_BURNS_FOR;

/** Walks on two floors, by the rooms they go through, the first aside. */
const WALKS = [
  [700n, 900n],
  [1500n, 2100n],
  [3001n, 77n],
  [2222n, 3333n],
].map(([x = 0n, y = 0n]) => {
  const from: Room = { n: 13, x, y };
  const to = { x: x + 40n, y: y + 40n };
  const { steps } = firstOf(route(senses.rolled, 13, from, to), 30);
  return { from, steps, rooms: [from, ...steps.map((on) => roomBeyond(on))] };
});

const roomOf = ({ rooms }: (typeof WALKS)[number], at: number): Room => {
  const room = rooms[at];
  assert.ok(room !== undefined);
  return room;
};

const seen = (stage: Stage) => {
  const shown = stage.shown.get('one');
  assert.ok(shown !== undefined);
  return shown;
};

/** The avenger of `stage` stands just outside the room of `quarry`, faceless, looking at them. */
function standsOutside(stage: Stage, quarry: Location): void {
  const { pose, being } = seen(stage);
  assert.equal(being.state, 'hunting', 'faceless');
  assert.notEqual(pose.room, quarry.room);
  assert.ok(distance(pose, { ...quarry, ...MIDDLE }) < 0.75, 'by the doorway');
  assert.ok(Math.cos(pose.yaw - headingTo(pose, quarry)) > 0.99, 'looks in');
}

/** Walks the quarry of `stage` from `at` through `steps`, from `from` for `ms`, `sees` called at every word. */
function walked(
  stage: Stage,
  at: Location,
  steps: readonly Passing[],
  from: number,
  ms: number,
  sees?: (at: Location) => void,
): Location {
  const gait = { sidesPerSecond: WALK_SPEED, berth: 0.5 };
  const goes = threaded(at, steps, MIDDLE, gait, from);
  for (let now = from; now < from + ms; now += WORD) {
    const is = sampled(goes, now);
    stage.beings.whereabouts('who', is, now, false);
    stage.beings.tick(now);
    if (stage.deaths.length > 0) break;
    sees?.(is);
  }
  return sampled(goes, from + ms);
}

/** An avenger come from `from` that has just begun its lunge at `quarry`, and when. */
function lunging(from: Room, quarry: Location) {
  const stage = staged([avengerAt(standsIn(from, 0.2), quarry)]);
  const now = fidgeted(
    stage,
    quarry,
    NOW,
    NOW + 60_000,
    () => stage.shown.get('one')?.being.state === 'lunging',
  );
  assert.equal(seen(stage).being.state, 'lunging');
  assert.equal(stage.deaths.length, 0);
  return { stage, now };
}

describe('a room of their own', () => {
  it('keeps an avenger outside, looking in, however near they come', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 4));
      const stage = staged([avengerAt(standsIn(walk.from), quarry)]);
      stage.owned.add(quarry.room);
      const now = fidgeted(stage, quarry, NOW, NOW + 40_000);
      standsOutside(stage, quarry);
      const { pose } = seen(stage);
      // Up to the wall it stands behind, and about there.
      const way = headingTo(quarry, pose);
      const near = {
        ...quarry,
        u: 0.5 + 0.45 * Math.cos(way),
        v: 0.5 + 0.45 * Math.sin(way),
      };
      assert.ok(distance(near, pose) < 0.4);
      fidgeted(stage, near, now, now + 20_000);
      standsOutside(stage, near);
      assert.equal(stage.deaths.length, 0);
    }
  });

  it('is walked out of by one inside when it is bought', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 2), 0.8, 0.8);
      const inside = { ...quarry, u: 0.3, v: 0.3 };
      const stage = staged([avengerAt(inside, quarry)]);
      ticked(stage, NOW, NOW + 3000);
      stage.owned.add(quarry.room);
      fidgeted(stage, quarry, NOW + 3000, NOW + 20_000);
      standsOutside(stage, quarry);
      assert.equal(stage.deaths.length, 0);
    }
  });

  it('ends a lunge as they cross its threshold', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 3));
      const { stage, now } = lunging(walk.from, standsIn(roomOf(walk, 2)));
      stage.owned.add(quarry.room);
      fidgeted(stage, quarry, now, now + 10_000);
      assert.equal(stage.deaths.length, 0);
      standsOutside(stage, quarry);
    }
  });

  it('is one with those that adjoin it: an avenger stays out of them all', () => {
    for (const walk of WALKS) {
      const own = [4, 5, 6].map((at) => roomKey(roomOf(walk, at)));
      const quarry = standsIn(roomOf(walk, 6));
      const comes = staged([avengerAt(standsIn(walk.from), quarry)]);
      const waits = staged([avengerAt(standsIn(roomOf(walk, 5)), quarry)]);
      for (const stage of [comes, waits]) {
        for (const room of own) stage.owned.add(room);
        fidgeted(stage, quarry, NOW, NOW + 40_000);
        const { pose, being } = seen(stage);
        assert.equal(being.state, 'hunting', 'faceless');
        assert.ok(!own.includes(pose.room), `stands in ${pose.room}`);
        const beside = own.map((room) =>
          distance(pose, standsIn(roomAt(room))),
        );
        assert.ok(Math.min(...beside) < 0.75, 'by a doorway');
        assert.equal(stage.deaths.length, 0);
      }
    }
  });

  it('is left by several at once, whether a match burns or not, for places outside of their own', () => {
    for (const walk of WALKS) {
      const own = [4, 5, 6].map((at) => roomKey(roomOf(walk, at)));
      const quarry = standsIn(roomOf(walk, 6));
      const stage = staged(
        [4, 5, 0, 1].map((at) =>
          avengerAt(standsIn(roomOf(walk, at), 0.4), quarry, `${at}`),
        ),
      );
      for (const room of own) stage.owned.add(room);
      stage.match.burns = NOW + BURNS;
      fidgeted(stage, quarry, NOW, NOW + 60_000);
      const poses = [...stage.shown.values()].map(({ pose }) => pose);
      assert.equal(poses.length, 4);
      for (const { room } of poses) assert.ok(!own.includes(room), room);
      for (const [i, a] of poses.entries()) {
        for (const b of poses.slice(i + 1)) assert.ok(distance(a, b) > 0.2);
      }
      assert.equal(stage.deaths.length, 0);
    }
  });

  it('is left by one that stands in the room next to it when that is bought too', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 6));
      const stage = staged([avengerAt(standsIn(walk.from), quarry)]);
      stage.owned.add(quarry.room);
      const now = fidgeted(stage, quarry, NOW, NOW + 40_000);
      const { room } = seen(stage).pose;
      stage.owned.add(room);
      // Nobody stirs: it is not a step of theirs that sends it off.
      ticked(stage, now, now + 20_000);
      assert.ok(!stage.owned.has(seen(stage).pose.room));
      assert.equal(stage.deaths.length, 0);
    }
  });

  it('shelters nobody else', () => {
    const [walk] = WALKS;
    assert.ok(walk !== undefined);
    const quarry = standsIn(roomOf(walk, 2));
    const life = { ...avengerAt(standsIn(walk.from), quarry), by: 'other' };
    const stage = staged([life]);
    stage.owned.add(quarry.room);
    for (let now = NOW; now < NOW + 30_000; now += WORD) {
      const u = (now / WORD) % 2 === 0 ? 0.5 : 0.52;
      stage.beings.whereabouts('other', { ...quarry, u }, now, false);
      stage.beings.tick(now);
    }
    assert.equal(stage.deaths.length, 1);
  });

  it('is gone through like any other while they are elsewhere', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 5));
      const stage = staged([avengerAt(standsIn(walk.from), quarry)]);
      stage.owned.add(roomKey(roomOf(walk, 2)));
      const through = new Set<string>();
      fidgeted(stage, quarry, NOW, NOW + 60_000, () => {
        const pose = stage.shown.get('one')?.pose;
        if (pose !== undefined) through.add(pose.room);
        return stage.deaths.length > 0;
      });
      assert.ok(through.has(roomKey(roomOf(walk, 2))));
      assert.equal(stage.deaths.length, 1);
    }
  });

  it('keeps whoever left in it, and nobody once they step out', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 4));
      const stage = staged(
        [avengerAt(standsIn(walk.from), quarry)],
        () => false,
      );
      stage.owned.add(quarry.room);
      stage.beings.whereabouts('who', { ...quarry, u: 0.55 }, NOW, false);
      stage.beings.parted('who');
      const back = NOW + 3 * 86_400_000;
      ticked(stage, NOW, back);
      assert.equal(stage.deaths.length, 0);
      const kept = staged(stage.rows.values());
      kept.owned.add(quarry.room);
      fidgeted(kept, quarry, back, back + 1000);
      standsOutside(kept, quarry);
      const step = walk.steps[4];
      assert.ok(step !== undefined);
      walked(kept, quarry, [step], back + 1000, 10_000);
      assert.equal(kept.deaths.length, 1);
    }
  });
});

describe('a lit match', () => {
  it('keeps off one that stands by, which backs from whoever walks at it, facing them, till it is out', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 5));
      const stage = staged([avengerAt(standsIn(walk.from), quarry)]);
      ticked(stage, NOW, NOW + 60_000);
      const lit = NOW + 60_000;
      stage.match.burns = lit + BURNS;
      // Back the way it came, straight at it.
      const back = [
        ...route(senses.rolled, 13, roomOf(walk, 5), roomOf(walk, 2)),
      ];
      let least = Infinity;
      const at = walked(stage, quarry, back, lit, BURNS - WORD, (is) => {
        const { pose, being } = seen(stage);
        assert.equal(being.state, 'hunting', 'faceless');
        least = Math.min(least, distance(pose, is));
      });
      assert.ok(least > 0.4, `${least} off`);
      assert.equal(stage.deaths.length, 0);
      const { pose } = seen(stage);
      assert.ok(Math.cos(pose.yaw - headingTo(pose, at)) > 0, 'faces them');
      fidgeted(stage, at, lit + BURNS, lit + BURNS + 21_000);
      assert.equal(stage.deaths.length, 1);
    }
  });

  it('lets them out of a room of their own', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 4));
      const stage = staged([avengerAt(standsIn(walk.from), quarry)]);
      stage.owned.add(quarry.room);
      ticked(stage, NOW, NOW + 60_000);
      standsOutside(stage, quarry);
      const lit = NOW + 60_000;
      stage.match.burns = lit + BURNS;
      const out = [
        ...route(senses.rolled, 13, roomOf(walk, 4), roomOf(walk, 2)),
      ];
      walked(stage, quarry, out, lit, BURNS - WORD, (is) => {
        assert.ok(distance(seen(stage).pose, is) > 0.4);
      });
      assert.equal(stage.deaths.length, 0);
    }
  });

  it('is no news to one far off, which comes on and stops a few rooms short', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 7));
      const stage = staged([avengerAt(standsIn(walk.from), quarry)]);
      stage.match.burns = NOW + 60_000;
      const far = distance(standsIn(walk.from), quarry);
      fidgeted(stage, quarry, NOW, NOW + 30_000);
      const { pose } = seen(stage);
      const { steps } = firstOf(
        route(senses.rolled, 13, roomOf(walk, 7), roomOf(walk, 0)),
        30,
      );
      assert.ok(steps.length > 4 && distance(pose, quarry) < far, 'comes on');
      fidgeted(stage, quarry, NOW + 30_000, NOW + 59_000);
      assert.equal(stage.deaths.length, 0);
      assert.equal(seen(stage).pose.u, pose.u, 'stands');
    }
  });

  it('is feared on by one brought back from its row, though the world forgot the strike', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 2));
      const burns = NOW + 60_000;
      const stage = staged([
        { ...avengerAt(standsIn(walk.from), quarry), burns },
      ]);
      fidgeted(stage, quarry, NOW, burns - 1000);
      assert.equal(stage.deaths.length, 0);
      fidgeted(stage, quarry, burns, burns + 30_000);
      assert.equal(stage.deaths.length, 1);
    }
  });

  it('stops no lunge that has begun', () => {
    for (const walk of WALKS) {
      const quarry = standsIn(roomOf(walk, 2));
      const { stage, now } = lunging(walk.from, quarry);
      stage.match.burns = now + BURNS;
      ticked(stage, now, now + 3000);
      assert.equal(stage.deaths.length, 1);
    }
  });
});
