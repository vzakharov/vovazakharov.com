import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LISTED } from '@/arcade/shared/table';
import type { Verdict } from '@/arcade/entities/game';

import type { Held } from './held';
import { holdingOf } from './holding';
import { isListed, scoresOf } from './table';

/** A game whose expert scores `score` in its one act. */
function heldBy(score: number): Held {
  const holding = holdingOf('hunt by shoot as rail in open #3');
  assert.ok('game' in holding);
  const best = { isWon: true, ticks: 900, lives: 1, score };
  const verdict: Verdict = { fault: null, moves: [], best, novices: 1 };
  const verdicts = new Map(holding.acts.map((act) => [act, verdict]));
  return { ...holding, verdict, verdicts };
}

const HELD = heldBy(1000);

describe('scoresOf', () => {
  it('has names of its own, the best a little ahead of the expert', () => {
    const table = scoresOf(HELD, [], null);
    assert.equal(table.length, LISTED);
    assert.deepEqual(scoresOf(HELD, [], null), table);
    const [first, last] = [table.at(0)?.score ?? 0, table.at(-1)?.score ?? 0];
    assert.ok(first >= 1200 && first <= 2800);
    assert.ok(last > 0 && last < 1000);
  });

  it('puts what players scored among them by worth, and the last off it', () => {
    const own = scoresOf(HELD, [], null);
    const [best, , third] = own;
    assert.ok(best !== undefined && third !== undefined);
    const mine = { ...third, who: 'VOV' };
    const table = scoresOf(HELD, [mine], best.score + 10);
    assert.equal(table.length, LISTED);
    assert.deepEqual(table[0], { who: 'YOU', score: best.score + 10 });
    assert.deepEqual(table[3], mine);
    assert.deepEqual(table[4], third);
  });

  it('has a place for a score that beats its last alone', () => {
    const least = scoresOf(HELD, [], null).at(-1)?.score ?? 0;
    assert.ok(!isListed(HELD, [], least));
    assert.ok(isListed(HELD, [], least + 10));
    assert.ok(!isListed(HELD, [{ who: 'A.!', score: least + 10 }], least));
  });

  it('counts for something where the expert never scored', () => {
    const scores = scoresOf(heldBy(0), [], null).map(({ score }) => score);
    assert.ok(scores.every((score) => score >= 10));
  });
});
