import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { lately } from './lately';

const named = (name: string) => ({ name });

describe('lately', () => {
  it('works a thing out once, and never one it was told', () => {
    const { tell, get } = lately<{ name: string }>(2);
    const made = get('a', () => named('a'));
    assert.equal(
      get('a', () => assert.fail('asked again')),
      made,
    );
    const told = named('b');
    tell('b', told);
    assert.equal(
      get('b', () => assert.fail('asked though told')),
      told,
    );
  });

  it('forgets what was longest unasked for, and no more than it has to', () => {
    const { tell, get, keys } = lately<{ name: string }>(3);
    for (const key of ['a', 'b', 'c']) tell(key, named(key));
    get('a', () => assert.fail('forgotten too soon'));
    tell('b', named('another b'));
    assert.deepEqual(keys(), ['c', 'a', 'b']);
    tell('d', named('d'));
    assert.deepEqual(keys(), ['a', 'b', 'd']);
  });
});
