import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DRIVE_DOWN_TOKEN,
  fakeGoogle,
  FOREIGN_TOKEN,
  GOOD_GOOGLE_ID,
  GOOD_TOKEN,
} from './fake-google';
import { UnverifiedError, verifiedGoogleId } from './verified';

describe('verifiedGoogleId', () => {
  fakeGoogle();

  it('reads the account of a token issued to the cube', async () => {
    assert.equal(await verifiedGoogleId(GOOD_TOKEN), GOOD_GOOGLE_ID);
  });

  it('refuses a token issued to another app', async () => {
    await assert.rejects(verifiedGoogleId(FOREIGN_TOKEN), UnverifiedError);
  });

  it('refuses a token Google does not know', async () => {
    await assert.rejects(
      verifiedGoogleId('expired-or-made-up'),
      UnverifiedError,
    );
  });

  it('fails, as its own fault, when Drive fails', async () => {
    await assert.rejects(verifiedGoogleId(DRIVE_DOWN_TOKEN), (error) => {
      assert.ok(!(error instanceof UnverifiedError));
      return true;
    });
  });
});
