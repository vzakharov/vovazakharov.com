import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TALK } from '@/cube/shared/backend-protocol';

import { REST, SIGNS } from './signs';

describe('signs', () => {
  it('there are as many signs as the wire has numbers for, silence the first', () => {
    assert.equal(SIGNS.length, TALK.signs);
    assert.equal(SIGNS[REST]?.kind, 'rest');
  });
});
