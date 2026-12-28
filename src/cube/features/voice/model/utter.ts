import { settled, uttering } from '@/sound/shared/speech';

import type { Line } from './line';
import { chime, piped } from './speaker';
import type { Voice } from './voice';

/** How loud the chime is against the announcement after it. */
const CHIME = 0.5;

/**
 * `line` said by `voice`, as samples within ±1 at `sampleRate`: the same
 * samples for the same line, voice and rate. A line with a chime has it
 * first, and a piped voice comes through its loudspeaker, chime and all.
 */
export function utter(
  line: Line,
  voice: Voice,
  sampleRate: number,
): Float32Array {
  const { samples: said, render } = uttering(line, voice, sampleRate);
  render(Number.POSITIVE_INFINITY);
  const rung =
    line.chime === true ? chime(voice.hertz, sampleRate) : new Float32Array(0);
  const whole = new Float32Array(rung.length + said.length);
  whole.set(
    rung.map((sample) => sample * CHIME),
    0,
  );
  whole.set(said, rung.length);
  if (!voice.piped) return whole;
  const aloud = piped(whole, sampleRate);
  settled(aloud, sampleRate);
  return aloud;
}
