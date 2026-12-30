import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { claimText } from '@/cube/shared/backend-protocol';

import { claimInFragment, cubonLink, isClaimable } from './cubon-link';

const CLAIM = claimText({
  giver: 'a'.repeat(64),
  id: '4711-0',
  passed: 2,
  seal: 'b'.repeat(64),
});
const PAGE = { origin: 'https://example.com', pathname: '/cube' };

describe('a link to a cubon', () => {
  it('leads to the page with the claim in its fragment, as it is', () => {
    const { href, hash, search } = new URL(cubonLink(CLAIM, PAGE));
    assert.equal(href, `https://example.com/cube#cubon=${CLAIM}`);
    // Kept from every server on the way, the cube's own too.
    assert.equal(search, '');
    assert.equal(claimInFragment(hash.slice(1)), CLAIM);
  });

  it('is told from any other fragment', () => {
    for (const other of ['', 'awake', 'AbC_-9', 'cubon'])
      assert.equal(claimInFragment(other), null);
  });

  it('is good for nothing once cut short, with nobody asked', async () => {
    const cut = ['', CLAIM.slice(0, -1), CLAIM.split('.', 2).join('.')];
    assert.deepEqual(
      await Promise.all(cut.map(async (claim) => isClaimable(claim))),
      cut.map(() => false),
    );
  });
});
