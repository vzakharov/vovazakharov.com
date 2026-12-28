import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url } from './base64url';
import { shownId } from './shown-id';

/** The name of an ID whose first bytes are `bytes`, and its others zeros. */
const of = (...bytes: number[]): string => {
  const id = new Uint8Array(32);
  id.set(bytes);
  return shownId(base64url(id));
};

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
