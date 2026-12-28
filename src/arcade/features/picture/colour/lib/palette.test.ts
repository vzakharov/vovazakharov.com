import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { crowdedOn } from '../../machine/index.test-only';
import { INK, INK_ROWS, WRITTEN } from '../model/inks';
import { contrast, type Rgb } from '../model/rgb';
import { GUNS } from './guns';
import { type Inks, paletteOf } from './palette';

const design = crowdedOn(24, 18);

/** Every sort of palette, thrown ten times over. */
const palettes = Object.entries(GUNS).flatMap(([name, gun]) =>
  (['night', 'dusk', 'day'] as const).flatMap((hour) =>
    Array.from({ length: 10 }, (_, number) => ({
      name: `${name} ${hour} ${String(number)}`,
      palette: paletteOf(design, rollsOf(String(number)), {
        gun,
        hour,
        vivid: 1.15,
      }),
    })),
  ),
);

const of = ({ colours }: Inks, ink: number): Rgb => colours[ink] ?? [0, 0, 0];

describe('a machine’s colours', () => {
  it('leave words to be read on whatever they are written on', () => {
    for (const { name, palette } of palettes) {
      for (const ink of WRITTEN) {
        for (const ground of [INK.back, INK.panel, INK.box]) {
          const far = contrast(of(palette, ink), of(palette, ground));
          const least = ink === INK.text ? 7 : 4;
          assert.ok(
            far >= least,
            `${String(ink)} on ${String(ground)}, ${name}: ${far.toFixed(1)}`,
          );
        }
      }
    }
  });

  it('are as many as there are inks, each a whole number a gun has', () => {
    for (const { name, palette } of palettes) {
      assert.equal(palette.colours.length, INK_ROWS * 8);
      const bytes = [...Uint8ClampedArray.from(palette.colours.flat())];
      assert.deepEqual(palette.colours.flat(), bytes, name);
    }
  });

  it('have a row for each kind, and another for the second hue of one that has two', () => {
    const [{ palette } = { palette: null }] = palettes;
    assert.ok(palette !== null);
    const rows = design.kinds.map((_, id) => palette.rowOf(id));
    assert.equal(new Set(rows).size, design.kinds.length);
    assert.notEqual(palette.rowOf(0, 1), palette.rowOf(0));
    assert.ok(!rows.includes(palette.rowOf(0, 1)));
  });
});
