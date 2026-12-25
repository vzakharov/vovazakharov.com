import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Location } from '@/cube/shared/backend-protocol';
import { roomAt } from '@/cube/entities/world';

import { endOf, type Life } from '../../course';
import {
  fidgeted,
  lungingAt,
  NOW,
  revenantAt,
  type Stage,
  staged,
  standsIn,
  ticked,
} from './beings.test-kit';

const HOUR = 60 * 60 * 1000;

/** Where a revenant has its quarry in every test here. */
const KILLS = standsIn({ n: 13, x: 700n, y: 900n });
const QUARRY = { ...KILLS, u: 0.7 };
const FAR = standsIn({ n: 13, x: 720n, y: 911n });

const OTHER = revenantAt(FAR, QUARRY, 'two');

/** A stage on which one has just killed the quarry `other` is after as well; and when. */
function killed(other: Life = OTHER, isUnseen = false) {
  const stage = staged([lungingAt(KILLS, QUARRY), other], () => !isUnseen);
  const { now } = ticked(stage, NOW, NOW + HOUR, () => stage.deaths.length > 0);
  assert.equal(stage.deaths.length, 1);
  return { stage, now };
}

/** The rooms the other is shown in from `from` for an hour, never after anybody. */
function wandered(stage: Stage, from: number): Set<string> {
  const rooms = new Set<string>();
  ticked(stage, from, from + HOUR, () => {
    const shown = stage.shown.get('two');
    assert.ok(shown !== undefined);
    assert.equal(shown.being.state, 'hunting');
    assert.equal(shown.being.prey, undefined);
    rooms.add(shown.pose.room);
    return false;
  });
  return rooms;
}

const farthest = (from: Location, rooms: Iterable<string>): number => {
  const { x, y } = roomAt(from.room);
  const far = [...rooms].map((room) => {
    const at = roomAt(room);
    return Math.hypot(Number(at.x - x), Number(at.y - y));
  });
  return Math.max(...far);
};

/** On floor 5, where no portal leads. */
const SHALLOW = standsIn({ n: 5, x: 3n, y: 3n });

describe('a revenant whose quarry is out of its reach', () => {
  for (const [where, at, ashore] of [
    ['on a floor no portal leads to', SHALLOW, false],
    ['on the island', standsIn({ n: 1, x: 0n, y: 0n }), true],
  ] as const) {
    it(`wanders its floor while they are ${where}, and is after them on their return`, () => {
      const stage = staged([revenantAt(FAR, QUARRY, 'two')]);
      ticked(stage, NOW, NOW + 5000);
      stage.beings.whereabouts('who', at, NOW + 5000, ashore);
      stage.beings.parted('who');
      assert.equal(stage.beings.isHunted('who'), false);
      assert.equal(stage.beings.sins('who'), 1);
      const kept = staged(stage.rows.values());
      kept.beings.tick(NOW + 5000);
      const rooms = wandered(kept, NOW + 5000);
      assert.deepEqual(
        [...new Set([...rooms].map((key) => roomAt(key).n))],
        [13],
      );
      const back = NOW + 2 * HOUR;
      fidgeted(kept, QUARRY, back, back + HOUR);
      assert.equal(kept.deaths.length, 1);
    });
  }

  it('gives up a lunge as they go there', () => {
    const stage = staged([lungingAt({ ...KILLS, u: 0.1 }, FAR, 'two')]);
    stage.beings.whereabouts('who', SHALLOW, NOW, false);
    stage.beings.tick(NOW);
    wandered(stage, NOW);
    assert.equal(stage.deaths.length, 0);
  });
});

describe('a revenant whose quarry another has killed', () => {
  it('wanders its floor, settled nowhere and after nobody', () => {
    const { stage, now } = killed();
    const rooms = wandered(stage, now);
    assert.ok(rooms.size > 100, `${String(rooms.size)} rooms in an hour`);
    assert.ok(farthest(FAR, rooms) > 20);
    assert.deepEqual(
      [...new Set([...rooms].map((key) => roomAt(key).n))],
      [13],
    );
    assert.equal(stage.beings.isHunted('who'), false);
  });

  it('is a sin still, where the one that killed is atoned for', () => {
    const { stage } = killed();
    assert.deepEqual(stage.owed, [1]);
    assert.equal(stage.beings.sins('who'), 1);
    assert.equal(stage.beings.sins('another'), 0);
  });

  it('wanders on while its quarry is on the island, or on a floor no portal leads to', () => {
    const { stage, now } = killed();
    stage.beings.whereabouts('who', SHALLOW, now, true);
    stage.beings.whereabouts('who', SHALLOW, now + 1, false);
    assert.equal(stage.beings.isHunted('who'), false);
    wandered(stage, now + 2);
  });

  it('is after its quarry again on the first floor with portals', () => {
    const { stage, now } = killed();
    const back = standsIn({ n: 6, x: 3n, y: 3n });
    stage.beings.whereabouts('who', back, now, false);
    assert.equal(stage.beings.isHunted('who'), true);
    fidgeted(stage, back, now, now + HOUR, () => stage.deaths.length > 1);
    assert.equal(stage.deaths.length, 2);
  });

  it('will not begin where it burned at the time', () => {
    const lit = {
      ...OTHER,
      being: { state: 'lit' as const, since: NOW },
    };
    const { stage, now } = killed(lit);
    const states = new Set<string>();
    ticked(stage, now, now + HOUR, () => {
      const { being } = stage.shown.get('two') ?? {};
      if (being !== undefined) states.add(being.state);
      return being?.state === 'hunting';
    });
    assert.deepEqual([...states], ['lit', 'doused', 'hunting']);
    assert.equal(stage.beings.isHunted('who'), false);
  });

  it('is looked at minutes apart with nobody to see it', () => {
    const { stage, now } = killed(OTHER, true);
    const { plan } = stage.rows.get('two') ?? {};
    assert.ok(plan !== undefined);
    assert.ok(endOf(plan.course) - now > 4 * 60 * 1000);
  });
});
