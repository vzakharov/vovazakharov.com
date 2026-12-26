/** A filter with memory: tuned now and then, run once a sample. */
export type Tuned = {
  tune: (hertz: number, width: number) => void;
  run: (sample: number) => number;
};

/** The share of the sample rate past which a resonance cannot be made. */
const REACH = 0.47;

/**
 * One resonance of the throat: a two-pole filter passing what is far below
 * `hertz` as it came and ringing at `hertz`, the more the narrower `width`.
 * Tuned out of the sample rate's reach, it passes everything as it came.
 */
export function resonator(sampleRate: number): Tuned {
  let a = 1;
  let b = 0;
  let c = 0;
  let last = 0;
  let before = 0;
  return {
    tune: (hertz, width) => {
      const within = hertz < REACH * sampleRate;
      c = within ? -Math.exp((-2 * Math.PI * width) / sampleRate) : 0;
      b = within
        ? 2 *
          Math.exp((-Math.PI * width) / sampleRate) *
          Math.cos((2 * Math.PI * hertz) / sampleRate)
        : 0;
      a = 1 - b - c;
    },
    run: (sample) => {
      const out = a * sample + b * last + c * before;
      before = last;
      last = out;
      return out;
    },
  };
}

/** A band of whatever is put in, `width` hertz around `hertz`, as loud as it came. */
export function bandpass(sampleRate: number): Tuned {
  let gain = 0;
  let b = 0;
  let c = 0;
  let in1 = 0;
  let in2 = 0;
  let out1 = 0;
  let out2 = 0;
  return {
    tune: (hertz, width) => {
      const centre = Math.min(hertz, REACH * sampleRate);
      const radius = Math.exp((-Math.PI * width) / sampleRate);
      gain = (1 - radius * radius) / 2;
      b = 2 * radius * Math.cos((2 * Math.PI * centre) / sampleRate);
      c = -radius * radius;
    },
    run: (sample) => {
      const out = gain * (sample - in2) + b * out1 + c * out2;
      in2 = in1;
      in1 = sample;
      out2 = out1;
      out1 = out;
      return out;
    },
  };
}

/** A one-pole filter's share of the way to its input each sample. */
export const share = (hertz: number, sampleRate: number): number =>
  1 - Math.exp((-2 * Math.PI * hertz) / sampleRate);

/** One sample through a filter tuned to `hz` with resonance `q`. */
type Swept = (sample: number, hz: number, q: number) => number;

/**
 * A two-pole filter at `rate` (a state-variable one, stable while its tuning
 * moves every sample); a band's force is 1 whatever its `q`.
 */
export function filterOf(pass: 'low' | 'band' | 'high', rate: number): Swept {
  let ic1 = 0;
  let ic2 = 0;
  let [tuned, narrow] = [-1, -1];
  let [k, a1, a2, a3] = [0, 0, 0, 0];
  return (sample, hz, q) => {
    if (hz !== tuned || q !== narrow) {
      [tuned, narrow] = [hz, q];
      const g = Math.tan((Math.PI * Math.min(hz, rate * 0.45)) / rate);
      k = 1 / q;
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
    }
    const v3 = sample - ic2;
    const v1 = a1 * ic1 + a2 * v3;
    const v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    if (pass === 'low') return v2;
    return pass === 'band' ? k * v1 : sample - k * v1 - v2;
  };
}
