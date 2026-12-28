import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  bodyOf,
  type Control,
  type Design,
  stockOf,
  YOU,
} from '@/arcade/entities/game';

import { crowdedOn } from '../../machine/index.test-only';
import { mountOf } from './mount';

const plain = crowdedOn(24, 18);
const rival = plain.kinds.length;
const foe = plain.kinds.findIndex(({ role }) => role === 'foe');

const racing = (control: Control): Design => ({
  ...plain,
  control,
  kinds: [
    ...plain.kinds,
    bodyOf({
      role: 'foe',
      drive: { do: 'vie', after: foe },
      stock: stockOf(2),
    }),
  ],
});

describe('what a kind sits in', () => {
  it('is the same for the player and whoever vies with them, and nothing for the rest', () => {
    for (const [control, mount] of [
      ['car', 'kart'],
      ['ship', 'craft'],
      ['turret', 'gun'],
      ['walk', null],
    ] as const) {
      const design = racing(control);
      assert.equal(mountOf(design, YOU), mount);
      assert.equal(mountOf(design, rival), mount);
      assert.equal(mountOf(design, foe), null);
    }
  });
});
