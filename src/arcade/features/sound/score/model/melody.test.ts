import assert from 'node:assert/strict';
import { it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { METRES } from '../config/metres';
import { MODES } from '../config/modes';
import { TELLINGS } from '../config/plans';
import { isTone } from '../lib/scale';
import { chordsOf } from './harmony';
import { melodyOf } from './melody';
import { drawn } from './motif';
import { barOf, paletteOf, stepsOf, stressOf } from './rhythm';

it('holds and stresses no tone that is not of its chord', () => {
  for (const [name, mode] of Object.entries(MODES)) {
    for (const metre of Object.values(METRES)) {
      for (const [n, plan] of Object.values(TELLINGS).entries()) {
        const rolls = rollsOf(String(n)).under(name);
        const scale = { tonic: 60, mode };
        const says = drawn(
          barOf(metre, paletteOf(rolls, 0.4), rolls, 0),
          rolls,
        );
        const chords = (['open', 'home'] as const).flatMap((rest) =>
          chordsOf(scale, 4, { opensOn: 0, rest }, rolls.under(rest)),
        );
        const line = melodyOf(
          { says, answers: says },
          plan,
          { scale, metre, chords },
          3,
        );
        for (const { onset: at, stepsLong, scaleDegree } of line) {
          const bar = stepsOf(metre);
          if (stressOf(metre, at % bar) < 2 && stepsLong < 4) continue;
          const root = chords[Math.floor(at / bar)] ?? 0;
          assert.ok(isTone(scaleDegree, root), `${name}, ${String(at)}`);
        }
      }
    }
  }
});
