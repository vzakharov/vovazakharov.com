import assert from 'node:assert/strict';
import { it } from 'node:test';

import { bearerOf, opens } from './secret';

const secret = 'k'.repeat(32);

const carried = (authorization?: string) =>
  bearerOf({
    headers: new Headers(
      authorization === undefined ? {} : { Authorization: authorization },
    ),
  });

it('opens only for the whole secret', () => {
  assert.equal(opens(secret, secret), true);
  for (const wrong of [
    '',
    'k',
    `${secret.slice(1)}x`,
    `x${secret.slice(1)}`,
    secret.slice(1),
    `${secret}k`,
    `${secret}\0`,
  ])
    assert.equal(opens(wrong, secret), false, JSON.stringify(wrong));
});

it('compares bytes, so as many characters in a longer encoding are refused', () => {
  assert.equal(opens('é'.repeat(32), 'e'.repeat(32)), false);
  assert.equal(opens('é'.repeat(32), 'é'.repeat(32)), true);
});

it('opens for nobody when the secret is missing or short', () => {
  assert.equal(opens('', undefined), false);
  assert.equal(opens('undefined', undefined), false);
  assert.equal(opens('', ''), false);
  assert.equal(opens('k'.repeat(31), 'k'.repeat(31)), false);
});

it('reads a bearer token and nothing else', () => {
  assert.equal(carried(`Bearer ${secret}`), secret);
  assert.equal(carried(secret), '');
  assert.equal(carried(`Basic ${secret}`), '');
  assert.equal(carried(), '');
});
