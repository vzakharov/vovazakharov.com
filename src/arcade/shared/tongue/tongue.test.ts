import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '../rolls';
import { LATIN } from './config/latin';
import { apart, blotsOf, dotsOf } from './lib/dots';
import { laid } from './lib/laid';
import { type Tongue, tongueAt, tongueOf } from './tongue';

const TONGUES = Array.from({ length: 18 }, (_, nth) => tongueAt(nth));

const SAID = [
  'PRESS BUTTON',
  'GAME OVER!',
  'HIGH SCORE 12400',
  'GATHER ALL THE LAMPS. THE MOTHS HUNT YOU.',
  "DON'T TOUCH THE KEEPER'S HALF-LIT LAMPS, OR ELSE...",
  '© 1983 GARDEN MACHINES',
  '1ST: 50% (OF 200) "WHY?"',
  'A',
  'THE',
  'TO',
];

/** What `letters` has none of, being written as we write it. */
const LEFT_AS_IS = /^[\d !"#%&'()*+,./:;<=>?©…-]$/;

const each = (check: (tongue: Tongue, nth: number) => void): void => {
  for (const [nth, tongue] of TONGUES.entries()) check(tongue, nth);
};

describe('tongueAt', () => {
  it('has letters on the net alone, any two of them told apart at five dots by seven', () => {
    each(({ letters }, nth) => {
      const strokes = Object.values(letters);
      const drawn = strokes.map((letter) => dotsOf(letter));
      for (const [n, one] of drawn.entries()) {
        assert.match(strokes[n] ?? '', /^[0-4][0-6](?:[ |][0-4][0-6])*$/);
        assert.equal(blotsOf(one), 0, `${String(nth)}: ${strokes[n] ?? ''}`);
        for (const [m, other] of drawn.slice(0, n).entries()) {
          assert.ok(
            apart(one, other) >= 2,
            `${String(nth)}: ${strokes[n] ?? ''} and ${strokes[m] ?? ''}`,
          );
        }
      }
    });
  });

  it('has no letter that is a Latin one, but for the marks', () => {
    const known = Object.values(LATIN).map((letter) => dotsOf(letter));
    each(({ letters, latin }) => {
      for (const [character, strokes] of Object.entries(letters)) {
        if (!/\p{L}/u.test(latin(character))) continue;
        const dots = dotsOf(strokes);
        assert.ok(known.every((letter) => apart(dots, letter) >= 4));
      }
    });
  });

  it('says the same for the same, however often it is asked and wherever the word stands', () => {
    each(({ say }) => {
      for (const line of SAID) assert.equal(say(line), say(line));
      const [lamp, moth] = [say('LAMP'), say('MOTH')];
      assert.notEqual(lamp, moth);
      assert.ok(say('LAMP 3').startsWith(lamp));
      assert.ok(say('LAMPS').startsWith(lamp.slice(0, -1)));
    });
  });

  it('writes in its own letters and what every ROM has', () => {
    each(({ letters, say }, nth) => {
      for (const line of SAID) {
        const said = say(line);
        assert.notEqual(said.trim(), '', `${String(nth)}: ${line}`);
        for (const character of said) {
          assert.ok(
            Object.hasOwn(letters, character) || LEFT_AS_IS.test(character),
            `${String(nth)}: ${line}: ${character}`,
          );
        }
      }
    });
  });

  it('leaves numbers as they are', () => {
    each(({ say }) => {
      assert.match(say('HIGH SCORE 12400'), / 12400$/);
      assert.match(say('© 1983 GARDEN MACHINES'), /^© 1983 /);
    });
  });

  it('has no word too long for a title', () => {
    each(({ say }, nth) => {
      for (const word of 'EXTRAORDINARY TRANSMISSIONS LABYRINTHS GATHERING'.split(
        ' ',
      )) {
        for (const part of say(word).split(' ')) {
          assert.ok(part.length <= 9, `${String(nth)}: ${word}`);
        }
      }
    });
  });

  it('is written in Latin wherever it says a word', () => {
    each(({ say, latin }) => {
      for (const line of SAID) {
        assert.match(latin(say(line)), /\p{Lu}/u);
        assert.doesNotMatch(latin(say(line)), /\p{Co}/u);
      }
    });
  });
});

describe('tongueOf', () => {
  it('goes by the dice, and some tongues are met far more than others', () => {
    const met = new Map<Tongue, number>();
    for (let n = 0; n < 400; n += 1) {
      const tongue = tongueOf(rollsOf(String(n)));
      met.set(tongue, (met.get(tongue) ?? 0) + 1);
    }
    assert.equal(tongueOf(rollsOf('7')), tongueOf(rollsOf('7')));
    const counts = [...met.values()].toSorted((one, other) => other - one);
    assert.ok((counts[0] ?? 0) > 4 * (counts.at(-1) ?? 0));
  });
});

describe('laid', () => {
  it('turns a line that runs left about, its numbers and its brackets as they are read', () => {
    assert.equal(laid('AB 12.5 (C)', 'left'), '(C) 12.5 BA');
    assert.equal(laid('AB 12.5 (C)', 'right'), 'AB 12.5 (C)');
  });
});
