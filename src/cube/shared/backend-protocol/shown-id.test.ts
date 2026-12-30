import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url } from './base64url';
import { initialsOf, shownId } from './shown-id';

/** An ID whose first bytes are `bytes`, and its others zeros. */
const idOf = (...bytes: number[]): string => {
  const id = new Uint8Array(32);
  id.set(bytes);
  return base64url(id);
};

const of = (...bytes: number[]): string => shownId(idOf(...bytes));

/** An ID whose first six bytes are `number`. */
const numbered = (number: number): string =>
  idOf(...[5, 4, 3, 2, 1, 0].map((at) => Math.floor(number / 256 ** at) % 256));

describe('shownId', () => {
  it('is a first name and a surname, or one name, for any public ID', () => {
    for (let fill = 0; fill < 256; fill += 5) {
      const name = shownId(base64url(new Uint8Array(32).fill(fill)));
      assert.match(name, /^(?:[A-Z][a-z]{1,2} [A-Z][a-z]{5}|[A-Z][a-z]{0,6})$/);
    }
  });

  it('is one short name where the number is small', () => {
    assert.equal(of(0, 0, 0, 0, 0, 0), 'B');
    // 1,234,567,890, its README's own example.
    assert.equal(of(0, 0, 0x49, 0x96, 0x02, 0xd2), 'Fam Rufyup');
    assert.equal(of(0, 0, 0, 0, 0x07, 0xd0), 'Cbab');
  });

  it('tells IDs apart that differ in case alone', () => {
    assert.notEqual(shownId('a'.repeat(43)), shownId(`A${'a'.repeat(42)}`));
  });
});

describe('initialsOf', () => {
  it('is the consonant each syllable of the name begins with', () => {
    // `Fam Rufyup`, `Cbab` and `B`.
    assert.equal(initialsOf(numbered(1_234_567_890)), 'FRY');
    assert.equal(initialsOf(numbered(2000)), 'CB');
    assert.equal(initialsOf(numbered(0)), 'B');
  });

  it('is three consonants for all but the shortest names', () => {
    for (let fill = 0; fill < 256; fill += 1) {
      const id = base64url(new Uint8Array(32).fill(fill));
      const isShort = shownId(id).length < 7;
      if (!isShort) assert.match(initialsOf(id), /^[B-DF-HJ-NP-TV-Z]{3}$/);
    }
  });

  it('spells no slur', () => {
    const seen = new Set<string>();
    // Every pair and trio of initials comes up a few times over.
    for (let nth = 0; nth < 60_000; nth += 1) {
      seen.add(initialsOf(numbered((nth * 7_919_345_671) % 2000 ** 3)));
    }
    for (const slur of ['FGT', 'KKK', 'NGG', 'NGR']) {
      assert.ok(seen.has(`J${slur.slice(1)}`), slur);
      assert.ok(!seen.has(slur), slur);
    }
  });
});
