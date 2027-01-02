import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decodeAddress, planted } from '@/cube/entities/world';

import { CREATURES } from '../model/made';
import { creatureInFragment, creatureLink } from './creature-link';

describe('a link to a creature', () => {
  it('leads to the cube with its name in the fragment, and no room of it', async () => {
    const fragments = CREATURES.map((creature) => {
      const link = new URL(creatureLink(creature), 'https://example.com');
      const { pathname, search, hash } = link;
      assert.equal(pathname, '/cube');
      assert.equal(search, '');
      assert.equal(creatureInFragment(hash.slice(1)), creature.name);
      return hash.slice(1);
    });
    assert.deepEqual(
      await Promise.all(
        fragments.map(async (fragment) => decodeAddress(planted, fragment)),
      ),
      fragments.map(() => null),
    );
  });

  it('is told from any other fragment', () => {
    for (const other of ['', 'awake', 'AbC_-9', 'cubon=jarren', 'creature'])
      assert.equal(creatureInFragment(other), null);
  });
});
