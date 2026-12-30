import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { METRES, stepsOf } from '@/arcade/entities/theme';

import type { Groove } from './groove';
import { GROOVES } from './grooves';

describe('GROOVES', () => {
  for (const [name, groove] of Object.entries<Groove>(GROOVES)) {
    it(`has every pattern of ${name} last a bar, or a few`, () => {
      const steps = stepsOf(METRES[groove.metre]);
      const { drums, more, fill, basses, comps } = groove;
      const patterns = [
        ...[drums, more, fill].flatMap((drumming) => Object.values(drumming)),
        ...basses,
        ...comps,
      ];
      for (const pattern of patterns) {
        assert.equal(pattern.length % steps, 0, `${pattern} is out of step`);
      }
    });
  }
});
