import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { OCCASIONS, SAID_ON } from '../config/script';
import { lineOn, mouthAt, type Saying, spokenBy } from './saying';

describe('what the disguise says', () => {
  const as = null;
  const said: Saying[] = [
    { at: 10, text: 'Is this head taken?', as },
    { at: 14, text: 'Good.', as },
  ];

  it('has its mouth open over every line, and shut before, between and after', () => {
    for (const saying of said) {
      const { seconds } = spokenBy(saying).lips;
      const within = Array.from({ length: 20 }, (_, nth) =>
        mouthAt(said, saying.at + (nth / 20) * seconds),
      );
      assert.ok(Math.max(...within) > 0.3);
      assert.ok(within.every((open) => open >= 0 && open <= 1));
      assert.equal(mouthAt(said, saying.at - 0.01), 0);
      assert.equal(mouthAt(said, saying.at + seconds + 0.05), 0);
    }
  });

  it('sounds like whatever it is on', () => {
    const text = 'Who are you?';
    const voices = ([null, 'cardboard-box', 'tank', 'wall'] as const).map(
      (on) => JSON.stringify(spokenBy({ text, as: on }).voice),
    );
    assert.equal(new Set(voices).size, voices.length);
  });

  it('says every line of an occasion before any again, from another every night', () => {
    for (const on of OCCASIONS) {
      const all = SAID_ON[on].map((_, nth) => lineOn(on, 3, nth));
      assert.deepEqual(new Set(all), new Set(SAID_ON[on]));
    }
    const firsts = Array.from({ length: 30 }, (_, night) =>
      lineOn('holds', night, 0),
    );
    assert.ok(new Set(firsts).size > 6);
  });
});
