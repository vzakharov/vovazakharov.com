import { HEARD_AT } from './spectrum';

/** How far either side of a sample the ones that make it up lie, in samples at `HEARD_AT`. */
const REACH = 16;

const divisor = (a: number, b: number): number =>
  b === 0 ? a : divisor(b, a % b);

/**
 * Turns a sound of `rate` samples a second, a whole number, into one of
 * `HEARD_AT`, piece by piece: what a piece is too short to say is said with the
 * next, `REACH` samples late.
 */
export function slowing(rate: number): (samples: Float32Array) => Float32Array {
  const ratio = rate / HEARD_AT;
  const wide = Math.max(1, ratio);
  const reach = REACH * wide;
  const taps = 2 * Math.ceil(reach) + 1;
  // Where a sample falls between two of the sound's own comes round again.
  const phases = HEARD_AT / divisor(rate, HEARD_AT);
  const weights = Array.from({ length: phases }, (_, phase) => {
    const past = (phase * ratio) % 1;
    return Float64Array.from({ length: taps }, (_unused, i) => {
      const off = i - Math.ceil(reach) - past;
      if (Math.abs(off) > reach) return 0;
      const far = (Math.PI * off) / wide;
      const lobe = far === 0 ? 1 : Math.sin(far) / far;
      return (lobe * (0.5 + 0.5 * Math.cos((Math.PI * off) / reach))) / wide;
    });
  });
  /** What is still to be read, silence going before the first of it. */
  let kept = new Float32Array(Math.ceil(reach));
  /** Samples said, and how many of the sound's are gone from before `kept`. */
  let said = 0;
  let gone = -kept.length;
  return (samples) => {
    const all = new Float32Array(kept.length + samples.length);
    all.set(kept);
    all.set(samples, kept.length);
    const out: number[] = [];
    let first = Math.floor(said * ratio + 1e-9) - Math.ceil(reach) - gone;
    while (first + taps <= all.length) {
      const by = weights[said % phases];
      let sum = 0;
      for (let i = 0; i < taps; i += 1) {
        sum += (all[first + i] ?? 0) * (by?.[i] ?? 0);
      }
      out.push(sum);
      said += 1;
      first = Math.floor(said * ratio + 1e-9) - Math.ceil(reach) - gone;
    }
    const cut = Math.min(first, all.length);
    kept = all.slice(cut);
    gone += cut;
    return Float32Array.from(out);
  };
}
