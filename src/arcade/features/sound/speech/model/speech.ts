import { clamp } from '@/scene/shared/lib/ease';

import type { Samples } from '@/sound/shared/signal';
import {
  type Line,
  PAUSE,
  sounded,
  uttering,
  type Voice,
} from '@/sound/shared/speech';

import type { Rolls } from '@/arcade/shared/rolls';
import type { Stepped } from '@/arcade/shared/steps';

import { boxed, type Chip } from '../../board';

/** Samples a second a speaking chip makes, how many it makes at a time, and how many levels one can have. */
const CRUDE = 8000;
const AT_ONCE = 1280;
const CRUDE_LEVELS = 24;

/** How far past its last level a speaking chip is driven, to be heard across a room: what is louder comes out flat. */
const DRIVEN = 1.4;

/** How a machine talks: a buzzer where a throat would be, whose pitch hardly moves, in no hurry. */
export const speakerOf = (rolls: Rolls): Voice => ({
  source: 'buzz',
  hertz: 74 + 70 * rolls.share('hz'),
  tract: 1,
  tempo: 1 / (0.9 + 0.5 * rolls.share('slow')),
  airy: 0,
  lilt: 0.3,
  unsteady: 0,
  seed: rolls.whole('hiss', 0, 65_535),
});

/** `text` read letter by letter, as a machine reads. */
const lineOf = (text: string): Line => ({
  text,
  phones: text
    .split(' ')
    .flatMap((word, n) => [...(n === 0 ? [] : [PAUSE]), ...sounded(word)]),
  tune: 'fall',
});

/** `text` said by `speaker` out of `chip`'s cabinet at `rate`, about full scale. */
export function* spoken(
  { housing }: Chip,
  speaker: Voice,
  text: string,
  rate: number,
): Stepped<Samples> {
  const { samples: crude, render } = uttering(lineOf(text), speaker, CRUDE);
  while (!render(AT_ONCE)) yield;
  const samples = new Float32Array(Math.ceil((crude.length * rate) / CRUDE));
  for (let i = 0; i < samples.length; i += 1) {
    const sample = clamp(
      DRIVEN * (crude[Math.floor((i * CRUDE) / rate)] ?? 0),
      -1,
      1,
    );
    samples[i] = Math.round(sample * CRUDE_LEVELS) / CRUDE_LEVELS;
  }
  yield;
  return boxed(samples, housing, rate);
}
