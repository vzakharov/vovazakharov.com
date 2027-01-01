import {
  type Curve,
  FRAME_SECONDS,
  mouthed,
  type Voice,
} from '@/sound/shared/speech';

import { TALK } from '@/cube/shared/backend-protocol';

import { slowing } from '../../spectrum';

/** The throat speech is heard against: the cube's own, plain. */
export const PLAIN_THROAT: Voice = {
  source: 'throat',
  hertz: 115,
  tract: 1,
  tempo: 1,
  airy: 0.1,
  lilt: 1,
  unsteady: 0.3,
  seed: 1,
};

/** Samples a second the cube's mouth is sounded at to be heard. */
export const SAID_AT = 24_000;

/** Every curve of a mouth that is shaped for no vowel and makes no sound. */
export const STILL_MOUTH: Record<Curve, number> = {
  f1: 500,
  f2: 1500,
  f3: 2500,
  damp: 1,
  voicing: 0,
  breath: 0,
  hiss: 0,
  crackle: 0,
  hissCentre: 4000,
  hissWidth: 2000,
  semitones: 0,
};

/** What the cube's mouth sounds like held for `frames` as `held` says, and otherwise still. */
export function toneOf(
  frames: number,
  held: Partial<Record<Curve, number>>,
): Float64Array {
  const ticks = frames / TALK.frames / FRAME_SECONDS;
  const level = (curve: Curve): Float32Array =>
    new Float32Array(ticks).fill(held[curve] ?? STILL_MOUTH[curve]);
  const curves: Record<Curve, Float32Array> = {
    f1: level('f1'),
    f2: level('f2'),
    f3: level('f3'),
    damp: level('damp'),
    voicing: level('voicing'),
    breath: level('breath'),
    hiss: level('hiss'),
    crackle: level('crackle'),
    hissCentre: level('hissCentre'),
    hissWidth: level('hissWidth'),
    semitones: level('semitones'),
  };
  const sounding = mouthed({ ticks, curves }, PLAIN_THROAT, SAID_AT, 'mic');
  sounding.render(Number.POSITIVE_INFINITY);
  return Float64Array.from(slowing(SAID_AT)(sounding.samples));
}
