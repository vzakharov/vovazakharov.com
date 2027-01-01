import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { claimText } from '@/cube/shared/backend-protocol';

import { claimInFragment, cubonLink, isClaimable } from './cubon-link';

const CLAIM = claimText({
  giver: 'a'.repeat(43),
  id: '4711-0',
  passed: 2,
  seal: 'b'.repeat(43),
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

  it('is good while the world is out of reach, even halfway through its answer', async (t) => {
    const late = new DOMException('signal timed out', 'TimeoutError');
    const body = new ReadableStream({
      start: (sent) => {
        sent.error(late);
      },
    });
    const answer = Promise.resolve(new Response(body));
    const asked = t.mock.method(globalThis, 'fetch', async () => answer);
    assert.equal(await isClaimable(CLAIM), true);
    assert.equal(asked.mock.callCount(), 1);
  });
});
