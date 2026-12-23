import type { Rated, Rendering } from '@/cube/shared/lib/rendering';

/** The hertz a loudspeaker in a ceiling lets through. */
const LOW = 380;
const HIGH = 3200;

/** How hard the speaker is driven: past 1 its cone flattens the peaks. */
const DRIVE = 2.2;

/** The room's answers to the speaker: seconds after, and how loud. */
const ECHOES = [
  [0.083, 0.34],
  [0.147, 0.22],
  [0.231, 0.13],
] as const;

/** Seconds the room goes on answering after the speaker stops. */
const RING = 0.45;

/** A one-pole filter's share of the way to its input each sample. */
const share = (hertz: number, sampleRate: number) =>
  1 - Math.exp((-2 * Math.PI * hertz) / sampleRate);

/** A small loudspeaker's band, a sample at a time: only its middle, twice over at each end. */
function banded(sampleRate: number): (sample: number) => number {
  const low = share(LOW, sampleRate);
  const high = share(HIGH, sampleRate);
  const lows = [0, 0];
  const highs = [0, 0];
  return (sample) => {
    let kept = sample;
    for (const n of [0, 1]) {
      lows[n] = (lows[n] ?? 0) + low * (kept - (lows[n] ?? 0));
      kept -= lows[n] ?? 0;
      highs[n] = (highs[n] ?? 0) + high * (kept - (highs[n] ?? 0));
      kept = highs[n] ?? 0;
    }
    return kept;
  };
}

/**
 * `samples` as a ceiling loudspeaker gives them to a room: only the middle of
 * the band, twice over at each end, the peaks flattened, and the room's echoes
 * running `RING` seconds past the end.
 */
export function piped(samples: Float32Array, sampleRate: number): Float32Array {
  const out = new Float32Array(samples.length + Math.round(RING * sampleRate));
  const band = banded(sampleRate);
  const narrowed = samples.map((sample) => band(sample));
  let peak = 0;
  for (const sample of narrowed) peak = Math.max(peak, Math.abs(sample));
  if (peak === 0) return out;
  for (const [n, sample] of narrowed.entries()) {
    const driven = Math.tanh((DRIVE * sample) / peak);
    out[n] = (out[n] ?? 0) + driven;
    for (const [seconds, loud] of ECHOES) {
      const at = n + Math.round(seconds * sampleRate);
      out[at] = (out[at] ?? 0) + loud * driven;
    }
  }
  return out;
}

/** Seconds of nothing between one sound and the next. */
export type Paced = { pause: number };

/** `parts`, all at `rate`, one after another with `pause` seconds of nothing between. */
export function inTurn(
  parts: readonly Rendering[],
  { rate, pause }: Rated & Paced,
): Rendering {
  const gap = Math.round(pause * rate);
  const starts: number[] = [];
  let length = 0;
  for (const { samples } of parts) {
    starts.push(length);
    length += samples.length + gap;
  }
  const samples = new Float32Array(Math.max(0, length - gap));
  let part = 0;
  return {
    rate,
    samples,
    render: (count) => {
      for (;;) {
        const making = parts[part];
        if (making === undefined) return true;
        if (!making.render(count)) return false;
        samples.set(making.samples, starts[part]);
        part += 1;
      }
    },
  };
}

/** What the band leaves of a voice's peaks, made up for before the drive. */
const MAKE_UP = 1.6;

/**
 * `said` as a telephone gives it to the one ear against it: the loudspeaker's
 * band and its flattened peaks, with no room to answer.
 */
export function earpiece(said: Rendering): Rendering {
  const { rate } = said;
  const samples = new Float32Array(said.samples.length);
  const band = banded(rate);
  let done = 0;
  return {
    rate,
    samples,
    render: (count) => {
      if (done === 0 && !said.render(count)) return false;
      const upTo = Math.min(samples.length, done + count);
      for (; done < upTo; done += 1) {
        const heard = band(said.samples[done] ?? 0);
        samples[done] = Math.tanh(DRIVE * MAKE_UP * heard);
      }
      return done === samples.length;
    },
  };
}

/** The two notes of the chime, in hertz at a voice pitched at `CHIME_AT`. */
const NOTES = [659.3, 523.3] as const;
const CHIME_AT = 150;

/** Seconds between the chime's notes, each note's ring, and the hush after. */
const APART = 0.42;
const DECAY = 0.38;
const HUSH = 0.35;

/**
 * The two falling notes before an announcement, each a struck bar dying
 * away, tuned to the announcer: a low voice gets a low chime.
 */
export function chime(pitch: number, sampleRate: number): Float32Array {
  const seconds = APART * NOTES.length + DECAY + HUSH;
  const out = new Float32Array(Math.round(seconds * sampleRate));
  for (const [n, note] of NOTES.entries()) {
    const hertz = (note * pitch) / CHIME_AT;
    const from = Math.round(n * APART * sampleRate);
    for (let at = from; at < out.length; at += 1) {
      const since = (at - from) / sampleRate;
      const turn = 2 * Math.PI * hertz * since;
      const struck = Math.sin(turn) + 0.3 * Math.sin(2.76 * turn);
      out[at] = (out[at] ?? 0) + 0.5 * struck * Math.exp(-since / (DECAY / 3));
    }
  }
  return out;
}
