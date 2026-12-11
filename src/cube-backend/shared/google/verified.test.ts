import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  fakeGoogle,
  FOREIGN_TOKEN,
  GOOD_SUB,
  GOOD_TOKEN,
  NAMELESS_TOKEN,
} from './fake-google';
import { UnverifiedError, verifiedSub } from './verified';

describe('verifiedSub', () => {
  fakeGoogle();

  it('reads the account of a token issued to the cube', async () => {
    assert.equal(await verifiedSub(GOOD_TOKEN), GOOD_SUB);
  });

  it('refuses a token issued to another app', async () => {
    await assert.rejects(verifiedSub(FOREIGN_TOKEN), UnverifiedError);
  });

  it('refuses a token Google does not know', async () => {
    await assert.rejects(verifiedSub('expired-or-made-up'), UnverifiedError);
  });

  it('fails, as its own fault, when Google names no account', async () => {
    await assert.rejects(verifiedSub(NAMELESS_TOKEN), (error) => {
      assert.ok(!(error instanceof UnverifiedError));
      return true;
    });
  });
});
