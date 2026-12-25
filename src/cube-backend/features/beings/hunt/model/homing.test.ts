import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { CLEANS_FOR, type Location } from '@/cube/shared/backend-protocol';
import { roomAt, roomKey } from '@/cube/entities/world';

import { distance, type Life, lifeSchema } from '../../course';
import {
  lungingAt,
  NOW,
  passed,
  revenantAt,
  type Shown,
  type Stage,
  staged,
  standsIn,
  ticked,
} from './beings.test-kit';

const DAY = 24 * 60 * 60 * 1000;

/** Where every revenant here is with its quarry. */
const KILLS = standsIn({ n: 13, x: 700n, y: 900n });

const QUARRY = { ...KILLS, u: 0.7 };

/** `life`, had it been lit where it `stood`. */
const litOn = (stood: Location, life: Life): Life => ({
  ...life,
  home: { ...pick(stood, 'room'), beat: 3, stood },
});

/** One about to have its quarry, lit where it `stood`. */
const killerOf = (stood: Location): Life =>
  litOn(stood, lungingAt(KILLS, QUARRY));

/** Eyes on the rooms of `places` and no others: one seen all the way would have no revenant's door. */
const seenAt =
  (...places: Location[]) =>
  (room: string): boolean =>
    places.some((place) => place.room === room);

/** `stage` run until all its beings are mannequins; each as it was last shown, and when. */
function walkedHome(stage: Stage, beings: number) {
  const last = new Map<string, Shown>();
  const { now } = ticked(stage, NOW, NOW + DAY, () => {
    for (const [id, shown] of stage.shown) last.set(id, shown);
    return stage.settled.length === beings;
  });
  return { last, now };
}

/** Room sides that an instant in milliseconds since the epoch is out by, rounded, times any pace. */
const ROUNDED = 1e-7;

const isOn = (at: Location, stood: Location): void => {
  assert.equal(at.room, stood.room);
  assert.ok(distance(at, stood) < ROUNDED);
  assert.equal(at.scale, stood.scale);
  assert.ok(Math.abs(Math.sin((at.yaw - stood.yaw) / 2)) < 1e-9, 'its facing');
};

describe('a being that is over with its quarry', () => {
  it('walks back to its stand from another floor, facing as it did', () => {
    const stood = {
      ...standsIn({ n: 9, x: 33n, y: 120n }, 0.31, 0.64),
      yaw: 2.2,
    };
    const stage = staged([killerOf(stood)], seenAt(KILLS, stood));
    const { last } = walkedHome(stage, 1);
    assert.equal(stage.deaths.length, 1);
    assert.deepEqual(stage.settled, [stood.room]);
    assert.equal(stage.rows.size, 0);
    assert.equal(stage.shown.size, 0);
    const { pose, being } = last.get('one') ?? {};
    assert.ok(pose !== undefined);
    isOn(pose, stood);
    assert.equal(being?.state, 'homing');
    assert.equal(being.back?.beat, 3);
  });

  it('is home as well with nobody looking', () => {
    const stood = standsIn({ n: 30, x: 5_000_000n, y: 77n }, 0.4, 0.4);
    const stage = staged([killerOf(stood)], () => false);
    walkedHome(stage, 1);
    assert.deepEqual(stage.settled, [stood.room]);
  });

  it('goes back into no portal it has just come out of', () => {
    for (const x of [1_000_000n, 3_000_000n, 9_000_000n]) {
      const stood = standsIn({ n: 27, x, y: 77n });
      const stage = staged([killerOf(stood)], () => false);
      const { through, back } = passed(stage, 'homing');
      assert.ok(through > 1);
      assert.equal(back, 0);
    }
  });

  it('stays on its stand until it is clean', () => {
    const stage = staged([killerOf({ ...KILLS, u: 0.3, yaw: 1 })]);
    const { now } = walkedHome(stage, 1);
    const [dealt] = stage.deaths;
    assert.ok(dealt !== undefined);
    assert.ok(now >= dealt.death.at + 1000 * CLEANS_FOR);
    assert.ok(now < dealt.death.at + 1000 * (CLEANS_FOR + 1));
  });

  it('hunts nobody: whoever it killed is safe in its way', () => {
    const stood = standsIn({ n: 13, x: 706n, y: 903n });
    const stage = staged([killerOf(stood)]);
    ticked(stage, NOW, NOW + DAY, () => stage.deaths.length > 0);
    const states = new Set<string>();
    ticked(stage, NOW, NOW + DAY, () => {
      const { pose, being } = stage.shown.get('one') ?? {};
      if (pose !== undefined && being !== undefined) {
        states.add(being.state);
        assert.equal(being.prey, undefined);
        stage.beings.whereabouts('who', pose, NOW, false);
      }
      return stage.settled.length > 0;
    });
    assert.deepEqual([...states], ['homing']);
    assert.equal(stage.deaths.length, 1);
  });

  it('goes to the middle of its room where its row knows no more', () => {
    const { home, ...life } = revenantAt(KILLS, KILLS);
    const { room, beat } = home;
    const row = lifeSchema.parse({
      ...life,
      home: { room, beat },
      plan: { ...life.plan, next: { do: 'home' } },
    });
    const stage = staged([row]);
    const { last } = walkedHome(stage, 1);
    assert.equal(stage.deaths.length, 0);
    assert.deepEqual(stage.settled, [roomKey(roomAt(room))]);
    const { pose } = last.get('one') ?? {};
    assert.ok(pose !== undefined);
    isOn(pose, KILLS);
  });
});
