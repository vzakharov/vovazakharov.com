import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '../../engine';
import { briefingOf } from './briefing';

const { button, left } = PAD;

/** A play whose first game's card has been put away and the button let go. */
function begun() {
  const briefing = briefingOf<string>();
  briefing.turnTo('street');
  for (const input of [0, button, 0]) briefing.pass(input);
  return briefing;
}

describe('briefingOf', () => {
  it('holds a game until the button is pressed, however long that is', () => {
    const briefing = briefingOf<string>();
    briefing.turnTo('street');
    for (let nth = 0; nth < 50; nth += 1) {
      assert.equal(briefing.pass(left), null);
    }
    assert.equal(briefing.upFor(), 50);
    assert.equal(briefing.pass(left | button), left);
    assert.equal(briefing.upFor(), null);
  });

  it('takes a new press, not the one the play was begun with', () => {
    const briefing = briefingOf<string>();
    briefing.turnTo('street');
    assert.equal(briefing.pass(button), null);
    assert.equal(briefing.pass(button), null);
    assert.equal(briefing.pass(0), null);
    assert.notEqual(briefing.pass(button), null);
  });

  it('keeps the press that put a card away from the game', () => {
    const briefing = briefingOf<string>();
    briefing.turnTo('street');
    briefing.pass(0);
    assert.equal(briefing.pass(button), 0);
    assert.equal(briefing.pass(button | left), left);
    assert.equal(briefing.pass(0), 0);
    assert.equal(briefing.pass(button), button);
  });

  it('has a card for each game, once', () => {
    const briefing = begun();
    assert.equal(briefing.upFor(), null);
    briefing.turnTo('house');
    assert.equal(briefing.upFor(), 0);
    for (const input of [0, button, 0]) briefing.pass(input);
    briefing.turnTo('street');
    assert.equal(briefing.upFor(), null);
    assert.equal(briefing.pass(button), button);
  });
});
