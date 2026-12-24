import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LABEL_LONG } from '@/cube/shared/matchbox-label';

import { areaOf } from '../../shape';
import { WELCOME } from './welcome';

const patches = WELCOME.prints.flatMap((print) => print.patches);

describe('the welcome label', () => {
  it('keeps every patch on the paper, its corners counter-clockwise', () => {
    for (const patch of patches) {
      assert.ok(areaOf(patch) > 0);
      for (const [x, y] of patch) {
        assert.ok(Math.abs(x) <= LABEL_LONG && Math.abs(y) <= 1);
      }
    }
  });
});
