import type { Rendering } from '@/cube/shared/lib/rendering';

import { diceOf } from './chance';
import { bandpass, noise, resonator } from './filter';
import type { Line } from './line';
import { EXCITERS, type Setting } from './source';
import { chime, piped } from './speaker';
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
  const dull = 1 - Math.exp((-2 * Math.PI * SNAP_BRIGHT) / sampleRate);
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

/** Takes what stands still out of `samples`, in place, its loudest at `PEAK`. */
function level(samples: Float32Array, sampleRate: number): void {
  const keep = 1 - (2 * Math.PI * 40) / sampleRate;
  let last = 0;
  let out = 0;
  let peak = 0;
  for (const [n, sample] of samples.entries()) {
    out = sample - last + keep * out;
    last = sample;
    samples[n] = out;
    peak = Math.max(peak, Math.abs(out));
  }
  if (peak === 0) return;
  for (const [n, sample] of samples.entries()) {
    samples[n] = (sample * PEAK) / peak;
  }
}

const reader =
  (track: Track) =>
  (curve: Curve, at: number): number => {
    const frame = Math.min(track.ticks - 1, Math.floor(at));
    const values = track.curves[curve];
    const low = values[frame] ?? 0;
    return low + ((values[frame + 1] ?? low) - low) * (at - frame);
  };

/**
 * `line` as `voice`'s mouth says it, before any loudspeaker: a second of it
 * takes some 15 ms to make.
 */
export function uttering(
  line: Line,
  voice: Voice,
  sampleRate: number,
): Rendering {
  const track = trackOf(line, voice);
  const read = reader(track);
  const samples = new Float32Array(
    Math.round(track.ticks * FRAME_SECONDS * sampleRate),
  );
  const noiseOf = (path: string) =>
    noise(Math.floor(diceOf(voice.seed)(`${path}/${line.text}`) * 2 ** 32));
  const random = noiseOf('utter');
  const crackle = crackling(sampleRate, noiseOf('crackle'));
  const mouth = mouthOf({ voice, sampling: sampleRate, random });
  const perFrame = FRAME_SECONDS * sampleRate;
  let shaped = -1;
  let done = 0;
  return {
    rate: sampleRate,
    samples,
    render: (count) => {
      if (done === samples.length) return true;
      const upTo = Math.min(samples.length, done + count);
      for (; done < upTo; done += 1) {
        const at = done / perFrame;
        const frame = Math.floor(at);
        if (frame !== shaped) {
          mouth.shape((curve) => read(curve, frame), frame * FRAME_SECONDS);
          shaped = frame;
        }
        samples[done] =
          mouth.sound(
            read('voicing', at),
            read('breath', at),
            read('hiss', at),
          ) + crackle(read('crackle', at));
      }
      if (done < samples.length) return false;
      level(samples, sampleRate);
      return true;
    },
  };
}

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
  level(aloud, sampleRate);
  return aloud;
}
