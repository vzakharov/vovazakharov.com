import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TELL_NOBODY } from '../../engine';
import { designsOf } from './designs';
import { fidgeting } from './fidgeting.test-kit';
import { bareOf, outcomeOf, type Replay, rerunOf } from './outcome';
import { playthroughOf } from './playthrough';
import { PANEL, pressesFed, pressing } from './presses';
import { completeScript, readScript, spellScript } from './script';

const script = completeScript(
  readScript('hunt by shoot against hunters as walk in open #3'),
);
assert.ok('acts' in script);
const TEXT = spellScript(script);
const ACTS = bareOf(designsOf(script) ?? []);
const SEED = 5;

/** Somebody's play to its last life, and the score they saw. */
function played(): { replay: Replay; score: number } {
  const play = playthroughOf({ acts: ACTS, seed: SEED, hasCards: true });
  const { note, presses } = pressing();
  const hands = fidgeting(11);
  while (!play.isOver()) {
    const input = hands(play.ticks());
    note(input);
    play.tick(input, TELL_NOBODY);
  }
  const { score } = play.standing();
  const replay = { text: TEXT, seed: SEED, presses, ticks: play.ticks() };
  return { replay, score };
}

describe('outcomeOf', () => {
  const { replay, score } = played();

  it('comes to the score its player saw', () => {
    assert.ok(score > 0);
    assert.deepEqual(outcomeOf(replay), { score, isLost: true });
  });

  it('comes to the same where it is told of in parts, and run no further than it is known', () => {
    const { feed, hands } = pressesFed();
    const rerun = rerunOf(replay, hands);
    assert.ok(rerun !== null);
    const { presses, ticks } = replay;
    /** The tick each press was made at. */
    let at = 0;
    for (const press of presses) {
      at += Math.floor(press / PANEL);
      rerun.runTo(at);
      // Once it is lost, its player's hands may go on for a while.
      assert.ok(rerun.ticks() === at || rerun.outcome().isLost);
      feed([press]);
    }
    rerun.runTo(ticks + 1000);
    assert.ok(rerun.ticks() <= ticks);
    assert.deepEqual(rerun.outcome(), { score, isLost: true });
  });

  it('comes to another by another seed or other presses', () => {
    const others = [1, 2, 3, 4].map((more) =>
      outcomeOf({ ...replay, seed: SEED + more }),
    );
    assert.ok(others.some((outcome) => outcome?.score !== score));
    assert.equal(outcomeOf({ ...replay, presses: [] })?.score, 0);
  });

  it('knows a play that is not over', () => {
    assert.equal(outcomeOf({ ...replay, ticks: 200 })?.isLost, false);
  });

  it('takes a sentence only as the grammar spells it', () => {
    for (const text of ['no such words', TEXT.toUpperCase(), `${TEXT} `]) {
      assert.equal(outcomeOf({ ...replay, text }), null, text);
    }
  });
});
