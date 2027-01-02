import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Line, PAUSE } from './line';
import { lipsOf } from './lips';
import { uttering } from './utter';
import type { Voice } from './voice';

const VOICE: Voice = {
  source: 'throat',
  hertz: 110,
  tract: 1,
  tempo: 1,
  airy: 0.1,
  lilt: 1,
  unsteady: 0.5,
  seed: 1,
};

const line = (...phones: Line['phones']): Line => ({
  text: 'x',
  tune: 'fall',
  phones,
});

const openest = (said: Line): number => {
  const { seconds, openAt } = lipsOf(said, VOICE);
  return Math.max(
    ...Array.from({ length: 50 }, (_, nth) => openAt((nth / 50) * seconds)),
  );
};

describe('lipsOf', () => {
  const said = line({ phone: 'm' }, { phone: 'aa', stress: true }, PAUSE);

  it('takes as long as the line is heard for', () => {
    const { rate, samples } = uttering(said, VOICE, 8000);
    const { seconds } = lipsOf(said, VOICE);
    assert.ok(Math.abs(samples.length / rate - seconds) < 1e-3);
  });

  it('is shut before the line, after it, and over a pause', () => {
    const { seconds, openAt } = lipsOf(said, VOICE);
    for (const at of [-1, 0, seconds - 0.08, seconds + 1]) {
      assert.ok(openAt(at) < 0.05, String(at));
    }
  });

  it('opens wider for an "ah" than for an "ee"', () => {
    assert.ok(openest(line({ phone: 'aa' })) > 0.8);
    assert.ok(openest(line({ phone: 'iy' })) < 0.4);
  });
});
