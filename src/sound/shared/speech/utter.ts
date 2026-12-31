import { pathHash } from '@/dice/shared/roll';

import {
  bandpass,
  levelled,
  noise,
  type Rendering,
  resonator,
  share,
} from '@/sound/shared/signal';

import type { Line } from './line';
import { EXCITERS, type Setting } from './source';
import { type Curve, FRAME_SECONDS, type Track, trackOf } from './track';
import type { Voice } from './voice';

/** How wide the first three resonances ring, in hertz, undamped. */
const WIDTHS = [70, 100, 150] as const;

/** The fourth and fifth resonances, which no phone moves: hertz and width. */
const UPPER = [
  [3500, 250],
  [4500, 300],
] as const;

/** How loud a consonant's hiss at level 1 is against the voice. */
const HISS = 1.25;

/** The sample rate noise is as loud at as it is written. */
const HUSHED_AT = 16_000;

/** The loudest sample of a line. */
const PEAK = 0.9;

/** Hertz of the slow wobbles of a living voice's pitch, and how deep they go. */
const FLUTTER = [12.7, 7.1, 4.7] as const;
const FLUTTER_DEPTH = 0.012;

/**
 * What turns a moment of the track into a sample: shaped once a frame, at
 * `seconds` into the line, from the frame's curves, then sounded once a
 * sample at that sample's levels.
 */
type Mouth = {
  shape: (now: (curve: Curve) => number, seconds: number) => void;
  sound: (voicing: number, breath: number, hiss: number) => number;
};

const hushOf = (sampleRate: number) => Math.sqrt(sampleRate / HUSHED_AT);

/** A consonant's hiss: noise through its band. */
function hissing({ sampling: sampleRate, random }: Setting) {
  const hush = hushOf(sampleRate);
  const band = bandpass(sampleRate);
  return {
    tune: (now: (curve: Curve) => number) => {
      band.tune(now('hissCentre'), now('hissWidth'));
    },
    run: (hiss: number): number => band.run(random() * hush * hiss) * HISS,
  };
}

/** A source through five resonances in a row, a band of hiss beside them. */
function resonant(source: keyof typeof EXCITERS, setting: Setting): Mouth {
  const { voice, sampling: sampleRate } = setting;
  const excite = EXCITERS[source]({ ...setting, hush: hushOf(sampleRate) });
  const lower = WIDTHS.map(() => resonator(sampleRate));
  const upper = UPPER.map(([hertz, width]) => {
    const fixed = resonator(sampleRate);
    fixed.tune(hertz * voice.tract, width);
    return fixed;
  });
  const hisser = hissing(setting);
  let hertz = voice.hertz;
  return {
    shape: (now, seconds) => {
      const formants = [now('f1'), now('f2'), now('f3')];
      const leak = 1 + 2 * now('breath');
      for (const [n, filter] of lower.entries()) {
        const width = (WIDTHS[n] ?? 100) * (n === 0 ? leak : now('damp'));
        filter.tune(formants[n] ?? 0, width);
      }
      hisser.tune(now);
      const flutter = FLUTTER.reduce(
        (sum, wobble) => sum + Math.sin(2 * Math.PI * wobble * seconds),
        0,
      );
      hertz =
        voice.hertz *
        2 ** (now('semitones') / 12) *
        (1 + (FLUTTER_DEPTH * voice.unsteady * flutter) / FLUTTER.length);
    },
    sound: (voicing, breath, hiss) => {
      let sample = excite(hertz, voicing, breath);
      for (const filter of lower) sample = filter.run(sample);
      for (const filter of upper) sample = filter.run(sample);
      return sample + hisser.run(hiss);
    },
  };
}

/** How loud each of a whistle's three tones is. */
const TONES = [1, 0.6, 0.35] as const;

/** No throat: a pure tone on each resonance, and the hiss as it is. */
function whistling(setting: Setting): Mouth {
  const { sampling: sampleRate } = setting;
  const hisser = hissing(setting);
  const phases = [0, 0, 0];
  let steps = [0, 0, 0];
  return {
    shape: (now) => {
      steps = [now('f1'), now('f2'), now('f3')].map(
        (hertz) => (2 * Math.PI * Math.min(hertz, sampleRate / 2)) / sampleRate,
      );
      hisser.tune(now);
    },
    sound: (voicing, breath, hiss) => {
      let sample = 0;
      for (const [n, tone] of TONES.entries()) {
        const phase = (phases[n] ?? 0) + (steps[n] ?? 0);
        phases[n] = phase;
        sample += tone * Math.sin(phase);
      }
      return sample * 0.5 * (voicing + 0.6 * breath) + hisser.run(hiss);
    },
  };
}

/** How often the line snaps where it crackles, a second, and how loud. */
const SNAPS = 90;
const SNAP = 8;
/** Hertz a snap is dulled from, and the hiss under the snaps. */
const SNAP_BRIGHT = 2500;
const SNAP_HISS = 0.18;

/** A bad line: snaps of any size at any moment, and a hiss under them. */
function crackling(
  sampleRate: number,
  random: () => number,
): (loud: number) => number {
  const dull = share(SNAP_BRIGHT, sampleRate);
  let left = 0;
  return (loud) => {
    if (loud === 0) return 0;
    const snaps = Math.abs(random()) < SNAPS / sampleRate;
    const size = random();
    left += dull * ((snaps ? SNAP * size : 0) - left);
    return loud * (left + SNAP_HISS * hushOf(sampleRate) * size);
  };
}

const mouthOf = (setting: Setting): Mouth =>
  setting.voice.source === 'whistle'
    ? whistling(setting)
    : resonant(setting.voice.source, setting);

/** Takes what stands still out of a sound, a sample at a time. */
export function stirring(sampleRate: number): (sample: number) => number {
  const keep = 1 - (2 * Math.PI * 40) / sampleRate;
  let last = 0;
  let out = 0;
  return (sample) => {
    out = sample - last + keep * out;
    last = sample;
    return out;
  };
}

/** Takes what stands still out of `samples`, in place, its loudest at `PEAK`. */
export function settled(samples: Float32Array, sampleRate: number): void {
  const stirred = stirring(sampleRate);
  for (const [n, sample] of samples.entries()) samples[n] = stirred(sample);
  levelled(samples, Number.POSITIVE_INFINITY, PEAK);
}

/** What a curve is `at` so many frames into what is said. */
type Read = (curve: Curve, at: number) => number;

const reader =
  (track: Track): Read =>
  (curve, at) => {
    const frame = Math.min(track.ticks - 1, Math.floor(at));
    const values = track.curves[curve];
    const low = values[frame] ?? 0;
    return low + ((values[frame + 1] ?? low) - low) * (at - frame);
  };

/**
 * `voice`'s mouth, sounded a sample at a time by the curves it is given to
 * `read` and how far `at` into them it is; `grain` names the noise in it.
 */
export function sounding(
  voice: Voice,
  sampleRate: number,
  grain: string,
): (read: Read, at: number) => number {
  const words = pathHash(String(voice.seed));
  const noiseOf = (path: string) => noise(words(`voice/${path}/${grain}`));
  const random = noiseOf('utter');
  const crackle = crackling(sampleRate, noiseOf('crackle'));
  const mouth = mouthOf({ voice, sampling: sampleRate, random });
  let shaped = -1;
  return (read, at) => {
    const frame = Math.floor(at);
    if (frame !== shaped) {
      mouth.shape((curve) => read(curve, frame), frame * FRAME_SECONDS);
      shaped = frame;
    }
    return (
      mouth.sound(read('voicing', at), read('breath', at), read('hiss', at)) +
      crackle(read('crackle', at))
    );
  };
}

/**
 * `track` through `voice`'s mouth, exactly as loud as its curves have it:
 * `grain` names the noise in it, so that the same names make the same samples.
 */
export function mouthed(
  track: Track,
  voice: Voice,
  sampleRate: number,
  grain: string,
): Rendering {
  const read = reader(track);
  const samples = new Float32Array(
    Math.round(track.ticks * FRAME_SECONDS * sampleRate),
  );
  const sound = sounding(voice, sampleRate, grain);
  const perFrame = FRAME_SECONDS * sampleRate;
  let done = 0;
  return {
    rate: sampleRate,
    samples,
    render: (count) => {
      const upTo = Math.min(samples.length, done + count);
      for (; done < upTo; done += 1) {
        samples[done] = sound(read, done / perFrame);
      }
      return done === samples.length;
    },
  };
}

/**
 * `line` as `voice`'s mouth says it, before any loudspeaker: the same samples
 * for the same line, voice and rate. A second of it takes some 15 ms to make.
 */
export function uttering(
  line: Line,
  voice: Voice,
  sampleRate: number,
): Rendering {
  const said = mouthed(trackOf(line, voice), voice, sampleRate, line.text);
  let isWhole = false;
  return {
    ...said,
    render: (count) => {
      if (isWhole) return true;
      isWhole = said.render(count);
      if (isWhole) settled(said.samples, sampleRate);
      return isWhole;
    },
  };
}
