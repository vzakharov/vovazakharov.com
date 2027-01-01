import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Talking } from '@/cube/shared/backend-protocol';

import { SILENT_SIGN } from '../../signs';
import { lastOf, momentOf, releasedAt, type Talk, talkAfter } from './press';

const [VOWEL, NOW] = [2, 100];

const signs = (
  ...told: ReadonlyArray<readonly [sign: number, at: number]>
): Talking => ({
  talk: 'signs',
  signs: told.map(([sign, at]) => ({ sign, at, high: 0, loud: 1 })),
});

const hush = (at: number): Talking => ({ talk: 'hush', at });

/** The talk after all of `said`, each told so many seconds after `NOW`. */
const after = (
  ...said: ReadonlyArray<readonly [seconds: number, said: Talking]>
): Talk => {
  let talk: Talk = [];
  for (const [seconds, one] of said) talk = talkAfter(talk, one, NOW + seconds);
  return talk;
};

describe('what somebody says', () => {
  it('is shown a moment after it is told of', () => {
    const [press] = after([0, signs([VOWEL, 12])]);
    assert.ok(press !== undefined);
    assert.ok(momentOf(press, NOW) < 0.12);
    assert.ok(momentOf(press, NOW + 0.2) > 0.12);
  });

  it('is one press until the key is let go, and another after', () => {
    const held = after([0, signs([VOWEL, 0])], [0.2, signs([SILENT_SIGN, 20])]);
    assert.equal(held.length, 1);
    assert.equal(held[0]?.signs.length, 2);
    const again = after(
      [0, signs([VOWEL, 0])],
      [0.4, hush(40)],
      [0.6, signs([VOWEL, 0])],
    );
    assert.deepEqual(
      again.map((press) => releasedAt(press)),
      [0.4, Infinity],
    );
  });

  it('begins with its first sound, not with the key', () => {
    const [silent] = after([0, signs([SILENT_SIGN, 0])]);
    assert.equal(silent?.spoke, null);
    const [spoken] = after(
      [0, signs([SILENT_SIGN, 0])],
      [0.5, signs([VOWEL, 48])],
    );
    assert.equal(spoken?.spoke, 48);
  });

  it('waits for a sign that comes late, and shows it from its beginning', () => {
    const [press] = after(
      [0, signs([VOWEL, 0])],
      [1, signs([SILENT_SIGN, 30])],
    );
    assert.ok(press !== undefined);
    assert.ok(momentOf(press, NOW + 1) <= 0.3 + 1e-9);
  });

  it('ignores a hush where nobody holds the key', () => {
    assert.deepEqual(after([0, hush(10)]), []);
    const over = after([0, signs([VOWEL, 0])], [0.4, hush(40)]);
    assert.deepEqual(talkAfter(over, hush(90), NOW + 0.5), over);
  });

  it('keeps of a long press what may still be in sight', () => {
    const [press] = after(
      ...Array.from(
        { length: 200 },
        (_, i) => [i / 10, signs([VOWEL, i * 10])] as const,
      ),
    );
    assert.ok(press !== undefined);
    assert.ok(press.signs.length > 20 && press.signs.length < 80);
    assert.equal(press.spoke, 0);
  });

  it('is gone some time after the key is let go', () => {
    const talk = after([0, signs([VOWEL, 0])], [0.4, hush(40)]);
    assert.equal(lastOf(talk, NOW + 1).length, 1);
    assert.equal(lastOf(talk, NOW + 3).length, 0);
  });
});
