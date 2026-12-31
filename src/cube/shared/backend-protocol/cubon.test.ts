import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Claim, claimIn, claimText } from './cubon';

const CLAIM: Claim = {
  giver: `${'g-_'.repeat(14)}g`,
  id: '123456789-0',
  passed: 3,
  seal: 's'.repeat(43),
};

describe('the text of a claim', () => {
  it('is the claim again once read', () => {
    assert.deepEqual(claimIn(claimText(CLAIM)), CLAIM);
  });

  it('goes into a link as it is', () => {
    const text = claimText(CLAIM);
    assert.equal(encodeURIComponent(text), text);
  });

  it('is none where a part is cut off, added or of another shape', () => {
    const text = claimText(CLAIM);
    const wrong = [
      '',
      'cubon',
      text.slice(0, -1),
      `${text}.more`,
      claimText({ ...CLAIM, id: 'Not One' }),
      claimText({ ...CLAIM, passed: -1 }),
      claimText({ ...CLAIM, passed: Number.NaN }),
    ];
    for (const each of wrong) assert.equal(claimIn(each), null, each);
  });
});
