import { beaten, HELD_FOR, isHeld, noted, stopsIn } from '../../band';
import { type Blow, type Tone, written } from '../../score';
import type { Song } from '../../songs';

/** What comes out for each ear. */
export type Stereo = readonly [
  left: Float32Array<ArrayBuffer>,
  right: Float32Array<ArrayBuffer>,
];

/** How a song sounds from its `from`th sample on, for `count` of them: the same whichever way it was come to. */
export type Tape = (from: number, count: number) => Stereo;

/** How many semitones apart the notes that are made are: those between are the nearest one played faster or slower. */
const APART = 3;

/** Seconds a held note goes on under the one that takes it up. */
const TAKES_UP = 0.4;

/** How much louder everything together is made before it is held under 1. */
const LOUDER = 1.5;

/** `tone` in as many as it takes for none to be longer than an instrument's note is made. */
function taken(tone: Tone): Tone[] {
  const most = HELD_FOR - stopsIn(tone.by) - 0.05;
  if (!isHeld(tone.by) || tone.heldFor <= most) return [tone];
  const each = most - TAKES_UP;
  const count = Math.ceil((tone.heldFor - TAKES_UP) / each);
  return Array.from({ length: count }, (_, n) => ({
    ...tone,
    soundsAt: tone.soundsAt + n * each,
    heldFor: Math.min(most, tone.heldFor - n * each),
  }));
}

/** A sample `at` some way into `samples`, on a curve through the four about it. */
function curved(samples: Float32Array, at: number): number {
  const n = Math.floor(at);
  const x = at - n;
  const one = samples[n] ?? 0;
  const next = samples[n + 1] ?? 0;
  const before = samples[n - 1] ?? one;
  const after = samples[n + 2] ?? next;
  const rise = (next - before) / 2;
  const bend = before - 2.5 * one + 2 * next - after / 2;
  const twist = (after - before) / 2 + 1.5 * (one - next);
  return ((twist * x + bend) * x + rise) * x + one;
}

type MixedParams = { atSpeed: number; fullFor: number; fadesFor: number };

/** A song played at `rate`: what each of its notes is made of is made once, as it is first come to. */
export function tapeOf(song: Song, rate: number): Tape {
  const { tones: whole, blows } = written(song);
  const tones = whole
    .flatMap((tone) => taken(tone))
    .toSorted((one, other) => one.soundsAt - other.soundsAt);
  const made = new Map<string, Float32Array>();
  // What is driven harder is flatter for it, and no louder.
  const level = LOUDER / song.wornOut;
  const once = (key: string, make: () => Float32Array): Float32Array => {
    const samples = made.get(key) ?? make();
    made.set(key, samples);
    return samples;
  };

  /** Adds `samples` to a piece `from` where it begins, whole for as long as it is full and dying away after. */
  const mixed = (
    [left, right]: Stereo,
    { soundsAt, rightwards, loudness }: Tone | Blow,
    samples: Float32Array,
    from: number,
    { atSpeed, fullFor, fadesFor }: MixedParams,
  ): void => {
    const begins = Math.round(soundsAt * rate) - from;
    const turn = ((rightwards + 1) * Math.PI) / 4;
    const [toLeft, toRight] = [
      loudness * Math.cos(turn),
      loudness * Math.sin(turn),
    ];
    const lasts = Math.min((samples.length - 1) / atSpeed, fullFor + fadesFor);
    const until = Math.min(left.length, begins + Math.floor(lasts));
    const fades = 10 ** (-3 / Math.max(1, fadesFor));
    const stopsAt = begins + fullFor;
    const early = Math.max(0, begins);
    let dies = early > stopsAt ? fades ** (early - stopsAt) : 1;
    for (let i = early; i < until; i += 1) {
      if (i > stopsAt) dies *= fades;
      const into = i - begins;
      const sample =
        atSpeed === 1 ? (samples[into] ?? 0) : curved(samples, into * atSpeed);
      left[i] = (left[i] ?? 0) + sample * dies * toLeft;
      right[i] = (right[i] ?? 0) + sample * dies * toRight;
    }
  };

  return (from, count) => {
    const piece: Stereo = [new Float32Array(count), new Float32Array(count)];
    const [begins, ends] = [from / rate, (from + count) / rate];
    for (const tone of tones) {
      if (tone.soundsAt >= ends) break;
      const stops = stopsIn(tone.by);
      if (tone.soundsAt + tone.heldFor + stops < begins) continue;
      const near = APART * Math.round(tone.atSemitone / APART);
      const samples = once(`${tone.by} ${String(near)}`, () =>
        noted(tone.by, near, rate),
      );
      mixed(piece, tone, samples, from, {
        atSpeed: 2 ** ((tone.atSemitone - near) / 12),
        fullFor: tone.heldFor * rate,
        fadesFor: stops * rate,
      });
    }
    for (const blow of blows) {
      if (blow.soundsAt >= ends) break;
      const samples = once(blow.piece, () =>
        beaten(blow.piece, song.drums, rate),
      );
      if (blow.soundsAt + samples.length / rate < begins) continue;
      mixed(piece, blow, samples, from, {
        atSpeed: 1,
        fullFor: samples.length,
        fadesFor: 0,
      });
    }
    for (const ear of piece) {
      for (let i = 0; i < ear.length; i += 1) {
        ear[i] = level * Math.tanh(song.wornOut * (ear[i] ?? 0));
      }
    }
    return piece;
  };
}
