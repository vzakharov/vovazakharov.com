import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TALK } from '@/cube/shared/backend-protocol';

import { SIGNS, SILENT_SIGN } from './signs';

describe('signs', () => {
  it('there are as many signs as the wire has numbers for, silence the first', () => {
    assert.equal(SIGNS.length, TALK.signs);
    assert.equal(SIGNS[SILENT_SIGN]?.kind, 'rest');
  });
});
