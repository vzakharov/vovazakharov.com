import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import type { Location } from '@/cube/shared/backend-protocol';
import { RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
import {
  EXIT,
  type Room,
  roomAt,
  roomBeyond,
  roomKey,
  under,
  wayThrough,
} from '@/cube/entities/world';

import {
  distance,
  firstOf,
  LUNGE,
  type Passing,
  route,
  sampled,
  STANDS_OVER,
  threaded,
  TOUCH,
} from '../../course';
import { beingsOf } from './beings';
import {
  avengerAt,
  fidgeted,
  lungingAt,
  NOW,
  senses,
  type Stage,
  staged,
  standsIn,
  ticked,
  WORD,
} from './beings.test-kit';

const { rolled, holes } = senses;

/** Long walks on the shower floor, each from its first room. */
const WALKS: Array<{ from: Room; steps: Passing[] }> = [
  [700n, 900n],
  [1500n, 2100n],
  [3001n, 77n],
  [2222n, 3333n],
].map(([x = 0n, y = 0n]) => {
  const from = { n: 13, x, y };
  const to = { x: x + 40n, y: y + 40n };
  const { steps } = firstOf(route(rolled, 13, from, to), 70);
  return { from, steps };
});

/**
 * An avenger behind a player who goes ahead of it along a walk at `pace`, the
 * player three rooms on when it starts and breaking off for a run, where
 * `flees`, once it is `near` room sides from them.
 */
function chased(
  { from, steps }: (typeof WALKS)[number],
  pace: number,
  flees: { near: number } | null,
  seconds: number,
): Stage {
  const ahead = steps[2];
  assert.ok(ahead !== undefined);
  const start = standsIn(roomBeyond(ahead));
  const stage = staged([avengerAt(standsIn(from), start)]);
  const goes = (at: typeof start, left: Passing[], fast: number, now: number) =>
    threaded(
      at,
      left,
      { u: 0.5, v: 0.5 },
      { sidesPerSecond: fast, berth: 0.5 },
      now,
    );
  let left = steps.slice(3);
  let course = goes(start, left, Math.max(pace, 1e-6), NOW);
  let runs = false;
  for (let now = NOW; now < NOW + 1000 * seconds; now += WORD) {
    const at = sampled(course, now);
    stage.beings.whereabouts('who', at, now, false);
    stage.beings.tick(now);
    if (stage.deaths.length > 0) break;
    const { pose } = stage.shown.get('one') ?? {};
    if (flees === null || runs || pose === undefined) continue;
    if (distance(pose, at) > flees.near) continue;
    runs = true;
    // The steps still ahead of the room it is in by now.
    const passed = left.findIndex(
      (step) => roomKey(roomBeyond(step)) === at.room,
    );
    left = left.slice(passed + 1);
    course = goes(at, left, RUN_SPEED, now);
  }
  return stage;
}

/** Where the avenger of `stage` stands, faceless and short of a lunge at `quarry`. */
function stoodBy(stage: Stage, quarry: Location) {
  const { pose, being } = stage.shown.get('one') ?? {};
  assert.ok(pose !== undefined);
  assert.equal(being?.state, 'hunting', 'faceless');
  const far = distance(pose, quarry);
  assert.ok(far > 0.35 && far < LUNGE.from, `${far} off`);
  return pick(pose, 'room', 'u', 'v');
}

const nothing = (): void => undefined;

describe('an avenger', () => {
  it('has a player who walks on', () => {
    for (const walk of WALKS) {
      assert.equal(chased(walk, WALK_SPEED, null, 180).deaths.length, 1);
    }
  });

  it('comes just short of one who stands still, and has them at their first step', () => {
    for (const { from, steps } of WALKS) {
      const [, second, third] = steps;
      assert.ok(second !== undefined && third !== undefined);
      const quarry = standsIn(roomBeyond(second));
      const stage = staged([avengerAt(standsIn(from), quarry)]);
      assert.ok(!stage.beings.isStoodBy('who', NOW), 'two rooms off');
      ticked(stage, NOW, NOW + 30_000);
      const stood = stoodBy(stage, quarry);
      assert.ok(stage.beings.isStoodBy('who', NOW + 30_000));
      assert.ok(!stage.beings.isStoodBy('other', NOW + 30_000));
      ticked(stage, NOW + 30_000, NOW + 600_000);
      assert.deepEqual(stoodBy(stage, quarry), stood);
      assert.equal(stage.deaths.length, 0);
      const goes = threaded(
        quarry,
        [third],
        { u: 0.5, v: 0.5 },
        { sidesPerSecond: RUN_SPEED, berth: 0.5 },
        NOW + 600_000,
      );
      for (let now = NOW + 600_000; now < NOW + 610_000; now += WORD) {
        stage.beings.whereabouts('who', sampled(goes, now), now, false);
        stage.beings.tick(now);
      }
      assert.equal(stage.deaths.length, 1);
    }
  });

  it('stands by whom it was after when they left, till they are back and move', () => {
    const [walk] = WALKS;
    assert.ok(walk !== undefined);
    const { from, steps } = walk;
    const [first, second] = steps;
    assert.ok(first !== undefined && second !== undefined);
    const quarry = standsIn(roomBeyond(second));
    const stage = staged([avengerAt(standsIn(from), quarry)], () => false);
    // They leave in the middle of a step.
    stage.beings.whereabouts('who', { ...quarry, u: 0.55 }, NOW, false);
    stage.beings.parted('who');
    assert.ok(stage.beings.isHunted('who'));
    const back = NOW + 3 * 86_400_000;
    ticked(stage, NOW, back);
    assert.equal(stage.deaths.length, 0);
    const kept = staged(stage.rows.values());
    kept.beings.whereabouts('who', { ...quarry, u: 0.55 }, back, false);
    ticked(kept, back, back + 60_000);
    assert.equal(kept.deaths.length, 0);
    const over = back + 60_000;
    fidgeted(kept, quarry, over, over + 5000);
    assert.equal(kept.deaths.length, 1);
  });

  it('goes to one who moves about behind a door, and on through it', () => {
    let leaves = 0;
    for (const { from, steps } of WALKS) {
      const step = steps.find(({ hasLeaf }) => hasLeaf);
      if (step === undefined) continue;
      leaves += 1;
      const quarry = standsIn(roomBeyond(step));
      const stage = staged([avengerAt(standsIn(from), quarry)]);
      fidgeted(stage, quarry, NOW, NOW + 240_000);
      assert.equal(stage.deaths.length, 1);
    }
    assert.ok(leaves > 0);
  });

  it('is outrun by a player who runs before it is near enough to go for them', () => {
    for (const walk of WALKS) {
      const near = 1.5 * LUNGE.from;
      const { deaths } = chased(walk, WALK_SPEED, { near }, 75);
      assert.equal(deaths.length, 0);
    }
  });

  it('has a player who runs only once it goes for them', () => {
    for (const walk of WALKS) {
      const near = 0.95 * LUNGE.from;
      const { deaths } = chased(walk, WALK_SPEED, { near }, 75);
      assert.equal(deaths.length, 1);
    }
  });

  it('stands over whom it killed, then is a mannequin at home', () => {
    const at = standsIn({ n: 13, x: 700n, y: 900n });
    const quarry = { ...at, u: 0.7 };
    const stage = staged([avengerAt(at, quarry)], () => false);
    const killed = fidgeted(stage, quarry, NOW, NOW + 60_000);
    const { now } = ticked(stage, killed, NOW + 60_000);
    const [dealt] = stage.deaths;
    assert.ok(dealt !== undefined);
    assert.equal(dealt.account, 'who');
    const { pose, by } = dealt.death;
    assert.ok(
      Math.hypot(pose.u - by.u, pose.v - by.v) > TOUCH,
      'before it is on them',
    );
    assert.deepEqual(stage.settled, [at.room]);
    assert.equal(stage.rows.size, 0);
    assert.ok(now >= dealt.death.at + 1000 * STANDS_OVER);
  });

  it('stops short of whom it lunges at', () => {
    for (const { from, steps } of WALKS) {
      const [first] = steps;
      assert.ok(first !== undefined);
      const quarry = standsIn(from);
      const stage = staged(
        [avengerAt(standsIn(roomBeyond(first), 0.3, 0.7), quarry)],
        () => false,
      );
      fidgeted(stage, quarry, NOW, NOW + 60_000);
      const [dealt] = stage.deaths;
      assert.ok(dealt !== undefined);
      assert.ok(distance(dealt.death.by, dealt.death.pose) > TOUCH / 2);
    }
  });

  it('shares its quarry: one lunges, one death is enough for both', () => {
    const [walk] = WALKS;
    assert.ok(walk !== undefined);
    const quarry = standsIn(walk.from);
    const [first] = walk.steps;
    assert.ok(first !== undefined);
    const near = standsIn(roomBeyond(first));
    const stage = staged([
      avengerAt(near, quarry, 'one'),
      avengerAt({ ...near, u: 0.35 }, quarry, 'two'),
    ]);
    const lunging = () =>
      [...stage.shown.values()].filter(({ being }) => being.state === 'lunging')
        .length;
    let most = 0;
    const killed = fidgeted(stage, quarry, NOW, NOW + 60_000, () => {
      most = Math.max(most, lunging());
      return stage.deaths.length > 0;
    });
    ticked(stage, killed, NOW + 120_000, () => stage.settled.length === 2);
    assert.equal(most, 1);
    assert.equal(stage.deaths.length, 1);
  });

  it('goes after a player who dropped down a hole, by the hole', () => {
    const hole = holes.get(3);
    assert.ok(hole !== undefined);
    const { room, quarter } = hole;
    const above = standsIn(room);
    const below = under(room, quarter);
    const stage = staged([avengerAt(standsIn(room, 0.3, 0.3), above)]);
    fidgeted(stage, standsIn(below), NOW, NOW + 60_000);
    assert.equal(stage.deaths[0]?.death.by.room, roomKey(below));
  });

  /** The way out through the cube's one way out, east to south. */
  const { isEast, toward } = wayThrough(EXIT.wall, { n: 1, x: 0n, y: 0n });
  const outward = Math.atan2(isEast ? 0 : toward, isEast ? toward : 0);

  it('waits inside the way out for a player on the island, and goes on when they are back', () => {
    const at = standsIn({ n: 2, x: 1n, y: 1n });
    const stage = staged([avengerAt(at, at)]);
    stage.beings.whereabouts('who', at, NOW, true);
    const waited = NOW + 120_000;
    ticked(stage, NOW, waited);
    const { pose } = stage.shown.get('one') ?? {};
    assert.ok(pose !== undefined);
    assert.equal(roomAt(pose.room).n, 1);
    assert.ok(Math.abs(pose.yaw - outward) < 1e-6, 'looks out');
    assert.equal(stage.deaths.length, 0);
    fidgeted(stage, standsIn({ n: 1, x: 0n, y: 0n }), waited, waited + 30_000);
    assert.equal(stage.deaths.length, 1);
  });

  it('knows only what its rows do after a call that failed', () => {
    const at = standsIn({ n: 13, x: 700n, y: 900n });
    const quarry = { ...at, u: 0.7 };
    const deaths = new Array<string>();
    // A lunge begun, whose death the rows are yet to hear of.
    const row = lungingAt(at, quarry);
    let isBroken = true;
    const beings = beingsOf({
      senses,
      rows: { all: () => [row], put: nothing, drop: nothing },
      show: () => {
        if (isBroken) throw new Error('No room is shown');
      },
      seen: () => true,
      watched: () => true,
      bodyOf: () => null,
      isOwn: () => false,
      burnsUntil: () => 0,
      kill: (account) => {
        deaths.push(account);
      },
      owes: nothing,
      settle: nothing,
    });
    assert.throws(() => beings.tick(NOW + 5000));
    assert.equal(deaths.length, 1);
    isBroken = false;
    // The death was undone with the rest, so it is dealt again.
    beings.tick(NOW + 5000);
    assert.equal(deaths.length, 2);
  });
});
