import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '@/arcade/shared/pad';

import { blankWorld } from '../../engine';
import { type Briefing, briefingOf } from './briefing';
import type { Place } from './run';

const { button, left } = PAD;

const placeOf = (act: string, out: Place<string> | null): Place<string> => ({
  act,
  board: blankWorld(),
  before: null,
  door: null,
  out,
});

const STREET = placeOf('street', null);
const HOUSE = placeOf('house', STREET);

function begun(place = STREET): Briefing<string> {
  const briefing = briefingOf<string>();
  briefing.turnTo(place);
  return briefing;
}

/** A play that goes on, its card put away and the button let go. */
function underWay(): Briefing<string> {
  const briefing = begun();
  for (const input of [0, button, 0]) briefing.pass(input);
  return briefing;
}

describe('a card', () => {
  it('holds a game until the button is pressed, however long that is', () => {
    const briefing = begun();
    for (let nth = 0; nth < 50; nth += 1) {
      assert.equal(briefing.pass(left), null);
    }
    assert.deepEqual(briefing.up(), { tells: 'card', ticks: 50 });
    assert.equal(briefing.pass(left | button), left);
    assert.equal(briefing.up(), null);
  });

  it('takes a new press, not the one the play was begun with', () => {
    const briefing = begun();
    assert.equal(briefing.pass(button), null);
    assert.equal(briefing.pass(button), null);
    assert.equal(briefing.pass(0), null);
    assert.notEqual(briefing.pass(button), null);
  });

  it('keeps the press that put it away from the game', () => {
    const briefing = begun();
    briefing.pass(0);
    assert.equal(briefing.pass(button), 0);
    assert.equal(briefing.pass(button | left), left);
    assert.equal(briefing.pass(0), 0);
    assert.equal(briefing.pass(button), button);
  });

  it('is up for each game, once', () => {
    const briefing = underWay();
    briefing.turnTo(placeOf('field', null));
    assert.equal(briefing.up()?.tells, 'card');
    for (const input of [0, button, 0]) briefing.pass(input);
    briefing.turnTo(STREET);
    assert.equal(briefing.up(), null);
    assert.equal(briefing.pass(button), button);
  });
});

describe('a reminder', () => {
  it('is up behind a door, the first time alone', () => {
    const briefing = underWay();
    briefing.turnTo(HOUSE);
    assert.deepEqual(briefing.up(), { tells: 'reminder', ticks: 0 });
    for (let nth = 0; nth < 30; nth += 1) briefing.pass(0);
    assert.equal(briefing.pass(left), left);
    assert.equal(briefing.up(), null);
    briefing.turnTo(STREET);
    briefing.turnTo(HOUSE);
    assert.equal(briefing.up(), null);
  });

  it('stays for whoever holds or strikes what they came in with', () => {
    const briefing = underWay();
    briefing.turnTo(HOUSE);
    // Held on the way in and all through it.
    for (let nth = 0; nth < 60; nth += 1) {
      assert.equal(briefing.pass(left), null);
    }
    briefing.pass(0);
    assert.equal(briefing.pass(left), left);

    const hasty = underWay();
    hasty.turnTo(HOUSE);
    // Struck again at once, before anybody can have read a word.
    for (const input of [left, 0, left, 0, left]) {
      assert.equal(hasty.pass(input), null);
    }
    assert.equal(hasty.up()?.tells, 'reminder');
  });

  it('keeps the button that put it away from the game', () => {
    const briefing = underWay();
    briefing.turnTo(HOUSE);
    for (let nth = 0; nth < 30; nth += 1) briefing.pass(0);
    assert.equal(briefing.pass(button | left), left);
    assert.equal(briefing.pass(button), 0);
    assert.equal(briefing.pass(0), 0);
    assert.equal(briefing.pass(button), button);
  });
});
