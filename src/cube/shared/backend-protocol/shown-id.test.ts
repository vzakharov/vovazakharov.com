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
  it('is up to three syllables for any public ID', () => {
    for (let fill = 0; fill < 256; fill += 5) {
      const name = shownId(base64url(new Uint8Array(32).fill(fill)));
      assert.match(name, /^(?:[a-z]{1,3}-[a-z]{6}|[a-z]{1,7})$/);
    }
  });

  it('starts short where the number does', () => {
    assert.equal(of(0, 0, 0, 0, 0, 0), 'b');
    // 1,234,567,890, its README's own example.
    assert.equal(of(0, 0, 0x49, 0x96, 0x02, 0xd2), 'fam-rufyup');
    assert.equal(of(0, 0, 0, 0, 0x07, 0xd0), 'cbab');
  });

  it('tells IDs apart that differ in case alone', () => {
    assert.notEqual(shownId('a'.repeat(43)), shownId(`A${'a'.repeat(42)}`));
  });
});
