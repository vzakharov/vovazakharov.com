import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '@/arcade/entities/game';

import { briefingOf } from './briefing';

const { button, left } = PAD;

/** A play whose first game's card has been put away and the button let go. */
function begun() {
  const briefing = briefingOf<string>();
  briefing.turnTo('street');
  for (const input of [0, button, 0]) briefing.pass(input, 0.1);
  return briefing;
}

describe('briefingOf', () => {
  it('holds a game until the button is pressed, however long that is', () => {
    const briefing = briefingOf<string>();
    briefing.turnTo('street');
    for (let nth = 0; nth < 50; nth += 1) {
      assert.equal(briefing.pass(left, 1), null);
    }
    assert.equal(briefing.upFor(), 50);
    assert.equal(briefing.pass(left | button, 1), left);
    assert.equal(briefing.upFor(), null);
  });

  it('takes a new press, not the one the play was begun with', () => {
    const briefing = briefingOf<string>();
    briefing.turnTo('street');
    assert.equal(briefing.pass(button, 0.1), null);
    assert.equal(briefing.pass(button, 0.1), null);
    assert.equal(briefing.pass(0, 0.1), null);
    assert.notEqual(briefing.pass(button, 0.1), null);
  });

  it('keeps the press that put a card away from the game', () => {
    const briefing = briefingOf<string>();
    briefing.turnTo('street');
    briefing.pass(0, 0.1);
    assert.equal(briefing.pass(button, 0.1), 0);
    assert.equal(briefing.pass(button | left, 0.1), left);
    assert.equal(briefing.pass(0, 0.1), 0);
    assert.equal(briefing.pass(button, 0.1), button);
  });

  it('has a card for each game, once', () => {
    const briefing = begun();
    assert.equal(briefing.upFor(), null);
    briefing.turnTo('house');
    assert.equal(briefing.upFor(), 0);
    for (const input of [0, button, 0]) briefing.pass(input, 0.1);
    briefing.turnTo('street');
    assert.equal(briefing.upFor(), null);
    assert.equal(briefing.pass(button, 0.1), button);
  });
});
