import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { peakOf } from '../signal';
import { endless, type Moment } from './endless';
import { FRAME_SECONDS, type Track, trackOf } from './track';
import { mouthed, stirring } from './utter';
import type { Voice } from './voice';

const RATE = 16_000;

const ME: Voice = {
  source: 'throat',
  hertz: 100,
  tract: 1,
  tempo: 1,
  airy: 0.1,
  lilt: 1,
  unsteady: 0.3,
  seed: 7,
};

const SAID = trackOf(
  {
    text: 'see',
    tune: 'flat',
    phones: [{ phone: 's' }, { phone: 'iy' }],
  },
  ME,
);

/** `track` at `frame`, its voice, breath and hiss times `loud`. */
function momentOf({ curves }: Track, frame: number, loud: number): Moment {
  const at = (curve: keyof Moment): number => curves[curve][frame] ?? 0;
  return {
    f1: at('f1'),
    f2: at('f2'),
    f3: at('f3'),
    damp: at('damp'),
    voicing: at('voicing') * loud,
    breath: at('breath') * loud,
    hiss: at('hiss') * loud,
    crackle: at('crackle'),
    hissCentre: at('hissCentre'),
    hissWidth: at('hissWidth'),
    semitones: at('semitones'),
  };
}

/** `SAID` said `loud` by a mouth that is told no end of it. */
function said(loud: number): number[] {
  const say = endless(ME, RATE, SAID.ticks.toString());
  return Array.from({ length: SAID.ticks - 1 }, (_, frame) => [
    ...say({
      from: momentOf(SAID, frame, loud),
      to: momentOf(SAID, frame + 1, loud),
      at: frame * FRAME_SECONDS,
      seconds: FRAME_SECONDS,
    }),
  ]).flat();
}

describe('endless', () => {
  it('is the mouth that says a whole line, at one level', () => {
    const quiet = 0.25;
    const whole = mouthed(
      {
        ...SAID,
        curves: {
          ...SAID.curves,
          voicing: SAID.curves.voicing.map((v) => v * quiet),
          breath: SAID.curves.breath.map((v) => v * quiet),
          hiss: SAID.curves.hiss.map((v) => v * quiet),
        },
      },
      ME,
      RATE,
      SAID.ticks.toString(),
    );
    whole.render(Infinity);
    const stirred = stirring(RATE);
    const line = [...whole.samples].map((sample) => stirred(sample));
    const samples = said(quiet);
    const gain = peakOf(Float32Array.from(samples)) / peakOf(whole.samples);
    assert.ok(gain > 0.2 && gain < 0.5);
    const loudest = line.indexOf(line.toSorted((a, b) => b - a)[0] ?? 0);
    const level = (samples[loudest] ?? 0) / (line[loudest] ?? 1);
    for (const [n, sample] of samples.entries()) {
      assert.ok(Math.abs(sample - level * (line[n] ?? 0)) < 1e-4);
    }
  });

  it('never passes full scale, however loud it is steered', () => {
    const peak = peakOf(Float32Array.from(said(6)));
    assert.ok(peak > 0.8 && peak < 1);
  });
});
