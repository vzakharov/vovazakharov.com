import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fakeGoogle, GOOD_CLAIMS, NOW } from './fake-google';
import { googleKeys, verifiedSub } from './verified';

describe('verifiedSub', async () => {
  const google = await fakeGoogle();
  const keys = googleKeys();

  it('reads the account of a good token', async () => {
    const token = await google.token(GOOD_CLAIMS);
    assert.equal(await verifiedSub(token, keys, NOW), GOOD_CLAIMS.sub);
  });

  it('refuses a token for another client', async () => {
    const token = await google.token({ ...GOOD_CLAIMS, aud: 'another-client' });
    await assert.rejects(verifiedSub(token, keys, NOW));
  });

  it('refuses a token from another issuer', async () => {
    const token = await google.token({
      ...GOOD_CLAIMS,
      iss: 'https://evil.example',
    });
    await assert.rejects(verifiedSub(token, keys, NOW));
  });

  it('refuses an expired token', async () => {
    const token = await google.token({ ...GOOD_CLAIMS, exp: GOOD_CLAIMS.iat });
    await assert.rejects(verifiedSub(token, keys, NOW));
  });

  it('refuses a token signed by a key Google does not serve', async () => {
    const token = await google.forged(GOOD_CLAIMS);
    await assert.rejects(verifiedSub(token, keys, NOW));
  });

  it('refuses what is no token', async () => {
    await assert.rejects(verifiedSub('nonsense', keys, NOW));
  });
});
