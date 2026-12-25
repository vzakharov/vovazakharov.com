import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chanceAt } from '@/arcade/shared/chance';
import { blankGlass } from '@/arcade/shared/glass';

import { fedTo } from './fed';
import type { Held } from './held';
import { holdingOf } from './holding';
import type { Play } from './machine';
import { playedBy } from './plays';

const SEED = 5;

/** A game with two acts, and so two cards, that nobody lasts long in. */
const held = (): Held => {
  const holding = holdingOf(
    'gather by touch against hunters as walk in open then hunt by shoot as rail in open #3',
    null,
  );
  assert.ok('game' in holding);
  return { ...holding, verdict: null, verdicts: new Map() };
};

const glass = blankGlass();

/** Somebody who plays on by frames as uneven as a slow page's, pressing whatever comes to hand, until `isEnough`. */
function playing(play: Play) {
  let nth = 0;
  return (isEnough: () => boolean): void => {
    for (; !isEnough(); nth += 1) {
      const input = Math.floor(chanceAt(11, Math.floor(nth / 9)) * 32);
      play.frame(0.004 + 0.06 * chanceAt(12, nth), input, glass);
    }
  };
}

describe('fedTo', () => {
  it('plays what somebody else plays, a moment behind them', () => {
    const play = playedBy(held(), null, SEED);
    const playOn = playing(play);
    const fed = fedTo(held(), SEED);
    let told = 0;
    let toldAt = 0;
    while (!play.isOver()) {
      const until = play.ticks() + 6;
      playOn(() => play.ticks() >= until);
      fed.feed(play.presses.slice(told), play.ticks());
      told = play.presses.length;
      fed.run((play.ticks() - toldAt) / 30, Infinity);
      toldAt = play.ticks();
      assert.ok(fed.ticks() <= play.ticks());
      assert.ok(play.ticks() - fed.ticks() < 60);
    }
    while (!fed.isCaughtUp()) fed.run(0.1, Infinity);
    assert.equal(fed.ticks(), play.ticks());
    assert.deepEqual(fed.standing(), play.standing());
    assert.ok(fed.isOver());
  });

  it('is wound to a play that has long been on a little at a time', () => {
    const play = playedBy(held(), null, SEED);
    playing(play)(play.isOver);
    const fed = fedTo(held(), SEED);
    fed.feed(play.presses, play.ticks());
    fed.run(0, 0);
    assert.equal(fed.ticks(), 1);
    let looks = 0;
    for (; !fed.isCaughtUp(); looks += 1) fed.run(1 / 60, 1);
    assert.ok(looks > 1);
    assert.deepEqual(fed.standing(), play.standing());
  });
});
