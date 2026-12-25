import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '@/arcade/entities/game';

import { heldOf, padOf, pushedTo } from './pad';

const buttons = (...held: number[]) =>
  Array.from({ length: 17 }, (_, at) => ({ pressed: held.includes(at) }));

describe('what is held on a machine’s panel', () => {
  it('is the same by the arrows and by the letters', () => {
    assert.equal(
      heldOf(['ArrowLeft', 'ArrowUp']),
      heldOf(['KeyA', 'KeyW', 'KeyQ']),
    );
    assert.equal(heldOf(['Space', 'KeyD']), PAD.button | PAD.right);
  });

  it('takes a stick pushed well over, and slantwise as two ways', () => {
    assert.equal(pushedTo(0.2, -0.3), 0);
    assert.equal(pushedTo(0.7, -0.7), PAD.right | PAD.up);
  });

  it('takes a gamepad’s stick, cross and face buttons', () => {
    assert.equal(padOf({ axes: [-1, 0], buttons: buttons() }), PAD.left);
    assert.equal(
      padOf({ axes: [], buttons: buttons(2, 13) }),
      PAD.button | PAD.down,
    );
  });
});
