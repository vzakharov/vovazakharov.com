import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Facing,
  farSideOf,
  fromOtherSide,
  PORTALS,
  portalsNear,
  roomBeyond,
  roomKey,
} from '@/cube/entities/world';

import { endOf, type Life } from '../../course';
import {
  NOW,
  revenantAt,
  senses,
  type Stage,
  staged,
  standsIn,
  ticked,
} from './beings.test-kit';
import { areStanding, gathered, HOUR, livesOf } from './pack.test-kit';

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

describe('a portal one is on its way to', () => {
  const room = { n: 20, x: 300_000n, y: 200_000n };

  it('is nobody else’s till it is through, burning or hunting, whoever lit them, and all get where they go', () => {
    const quarry = standsIn({ ...room, n: 27 });
    const hunting = ['one', 'two', 'three'].map((id) =>
      revenantAt(standsIn(room), quarry, id),
    );
    const stage = staged(
      [
        ...hunting,
        { ...revenantAt(standsIn(room), quarry, 'four'), by: 'other' },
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

  it('brings all of a player’s revenants after them, one by one, by the portal they took', () => {
    // One that leads to the same place all the while they gather and follow.
    const door = portalsNear(senses.rolled, room, 40)
      .map((wall): Facing => ({ ...wall, toward: 1 }))
      .find((facing) => {
        const [first, ...later] = [0, 1, 2].map((minute) => {
          const far = farSideOf(facing, NOW + minute * PORTALS.periodMs);
          return far === null ? null : roomKey(far);
        });
        return first !== null && later.every((far) => far === first);
      });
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
