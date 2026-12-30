import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { canvasOf } from '../../canvas';
import { kitOf } from '../../kit';
import {
  CHIP_NAMES,
  crowdedOn,
  machineOf,
} from '../../machine/index.test-only';
import { groundOf } from './ground';

describe('the ground of a board seen in part', () => {
  it('is seen to go by on any hardware, whatever the dice', () => {
    const field = { x: 0, y: 0, wide: 80, tall: 60 };
    for (const design of [crowdedOn(48, 36), crowdedOn(64, 12)]) {
      for (const chip of CHIP_NAMES) {
        for (let number = 1; number <= 6; number += 1) {
          const kit = kitOf(machineOf(design, number), { chip, view: 'near' });
          const ground = groundOf(kit, { wide: 10, tall: 10 });
          const [here, there] = [0, 5].map((far) => {
            const canvas = canvasOf(80, 60);
            ground(canvas, field, 0, { x: far, y: far });
            return [...canvas.dots]
              .map((ink) => kit.palette.colours[ink]?.join('.'))
              .join(' ');
          });
          const { wide } = design.board;
          assert.notEqual(
            here,
            there,
            `${chip} ${String(number)}, ${String(wide)} wide`,
          );
        }
      }
    }
  });
});
