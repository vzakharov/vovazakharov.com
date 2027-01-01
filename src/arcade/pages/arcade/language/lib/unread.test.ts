import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Trouble } from '@/arcade/entities/game';
import { holdingOf } from '@/arcade/widgets/machine';

import { placeAt } from './address';
import { unreadOf } from './unread';

/** Why the sentence at `hash` makes no game. */
function whyAt(hash: string): Trouble {
  const place = placeAt(hash);
  assert.ok(place !== null && 'text' in place, hash);
  const holding = holdingOf(place.text);
  assert.ok(!('game' in holding), hash);
  return holding;
}

const toldAt = (hash: string, isAnew = false) =>
  unreadOf({ why: whyAt(hash), isAnew });

describe('a link that cannot be read', () => {
  it('has the word nobody knows named', () => {
    const { why } = toldAt('#outsneeze-by-touch-as-run-in-halves-1');
    assert.match(why, /the word “outsneeze” in it/);
  });

  it('has several words named, each once, and no more than anybody reads', () => {
    assert.match(
      toldAt('#outsneeze-by-hiccup-and-hiccup-in-halves-1').why,
      /the words “outsneeze” and “hiccup” in it/,
    );
    assert.match(
      toldAt('#qa-qb-qc-qd-qe-qf').why,
      /the words “qa”, “qb”, “qc” and others in it/,
    );
  });

  it('has a word named that does not go with the rest', () => {
    assert.match(
      toldAt('#hunt-by-shoot-against-marchers-as-ship-in-open-7').why,
      /no game together: “ship” does not go/,
    );
    assert.match(
      unreadOf({ why: { gene: '', fits: [] }, isAnew: false }).why,
      /no game together\.$/,
    );
  });

  it('is worth loading the page anew for once, and not again', () => {
    const hash = '#outsneeze-by-touch-as-run-in-halves-1';
    assert.equal(toldAt(hash).isWorthLoading, true);
    assert.equal(toldAt(hash, true).isWorthLoading, false);
    assert.notEqual(toldAt(hash).advice, toldAt(hash, true).advice);
  });
});
