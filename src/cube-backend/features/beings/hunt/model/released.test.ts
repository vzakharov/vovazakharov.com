import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Being } from '@/cube/shared/backend-protocol';

import type { Life } from '../../course';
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

const DAY = 86_400_000;
const ROOM = { n: 13, x: 700n, y: 900n };
const HERE = standsIn(ROOM);
/** Out of the reach of a lunge, in the same room. */
const APART = { ...HERE, u: 0.95 };

/** `stage` run until every being of it is a mannequin; the states each went through. */
function goneHome(stage: Stage, from: number): Array<Being['state']> {
  const states: Array<Being['state']> = [];
  ticked(stage, from, from + DAY, () => {
    for (const { being } of stage.rows.values()) {
      if (states.at(-1) !== being.state) states.push(being.state);
    }
    return stage.rows.size === 0;
  });
  assert.equal(stage.rows.size, 0, 'it is a mannequin again');
  assert.equal(stage.settled.length, 1);
  assert.deepEqual(stage.deaths, []);
  return states;
}

/** `life` once whoever lit it is gone, all that is kept of them checked to be gone with them. */
function releasedFrom(life: Life): Stage {
  const stage = staged([life]);
  stage.beings.release('who', NOW);
  const [row] = stage.rows.values();
  assert.ok(!JSON.stringify(row).includes('who'));
  assert.equal(stage.beings.sins('who'), 0);
  assert.equal(stage.beings.isHunted('who'), false);
  assert.equal(stage.beings.isStoodBy('who', NOW), false);
  return stage;
}

describe('a being whose player is gone for good', () => {
  it('walks home from its hunt, whoever stands before it', () => {
    const stage = releasedFrom(revenantAt(HERE, APART));
    fidgeted(stage, HERE, NOW, NOW + 5000);
    assert.deepEqual(goneHome(stage, NOW + 5000), ['homing']);
  });

  it('walks home from the middle of a lunge', () => {
    const stage = releasedFrom(lungingAt(HERE, APART));
    assert.deepEqual(goneHome(stage, NOW), ['homing']);
  });

  it('walks home from where it wanders', () => {
    const wandering = { ...revenantAt(HERE, HERE), quarry: null };
    const stage = releasedFrom(wandering);
    assert.deepEqual(goneHome(stage, NOW), ['homing']);
  });

  it('runs to its water while it burns, and walks home from there', () => {
    const stage = staged();
    const lit = { room: ROOM, beat: 0, feet: HERE, by: 'who' };
    stage.beings.ignite(lit, NOW);
    stage.beings.release('who', NOW + 1);
    assert.deepEqual(goneHome(stage, NOW + 1), ['lit', 'doused', 'homing']);
  });

  it('walks home from under the water', () => {
    const stage = staged();
    const lit = { room: ROOM, beat: 0, feet: HERE, by: 'who' };
    stage.beings.ignite(lit, NOW);
    const isDoused = () =>
      [...stage.rows.values()].some(({ being }) => being.state === 'doused');
    const { now } = ticked(stage, NOW, NOW + DAY, isDoused);
    assert.ok(isDoused());
    stage.beings.release('who', now);
    assert.deepEqual(goneHome(stage, now), ['doused', 'homing']);
  });

  it('goes on home where it was already on its way', () => {
    const stage = staged([lungingAt(HERE, { ...HERE, u: 0.7 })]);
    ticked(stage, NOW, NOW + DAY, () => stage.deaths.length > 0);
    const [was] = stage.rows.values();
    stage.deaths.length = 0;
    stage.beings.release('who', NOW + 1000);
    const [is] = stage.rows.values();
    assert.deepEqual(is, { ...was, by: null });
    assert.deepEqual(goneHome(stage, NOW + 1000), ['homing']);
  });

  it('is no other player’s to lose', () => {
    const theirs = { ...revenantAt(HERE, APART, 'two'), by: 'another' };
    const stage = staged([revenantAt(HERE, APART), theirs]);
    stage.beings.release('who', NOW);
    assert.deepEqual(stage.rows.get('two'), theirs);
    assert.equal(stage.beings.sins('another'), 1);
  });
});
