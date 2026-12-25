/** What can be said of a sound without hearing it. Levels are in decibels under full scale. */
export type Measures = {
  peakLevel: number;
  /** How loud it is on the whole, and in its loudest three seconds. */
  rms: number;
  loudest: number;
  /** The mean of its samples: anything but 0 is a loudspeaker held off its rest. */
  bias: number;
  /** The share of it that is silent. */
  silence: number;
  /** The most two samples next to each other are apart. */
  jump: number;
  /** Hertz that its power balances about. */
  brightness: number;
};

export const decibels = (force: number): number =>
  20 * Math.log10(Math.max(1e-7, force));

/** Seconds of the frames that silence is looked for in, and of what is loudest. */
const FRAME = 0.05;
const LOUD = 3;
const SILENT = 0.0015;

const powerOf = (samples: Float32Array): number => {
  let power = 0;
  for (const sample of samples) power += sample * sample;
  return power;
};

/**
 * The hertz a sound's power balances about, by how much it moves from sample
 * to sample: what a spectrum would say, without one.
 */
function centreOf(samples: Float32Array, rate: number): number {
  let [moved, last] = [0, 0];
  for (const sample of samples) {
    moved += (sample - last) ** 2;
    last = sample;
  }
  const power = powerOf(samples);
  if (power === 0) return 0;
  return (
    (Math.asin(Math.min(1, Math.sqrt(moved / power) / 2)) * rate) / Math.PI
  );
}

export function measured(samples: Float32Array, rate: number): Measures {
  let [peak, sum, jump, last] = [0, 0, 0, 0];
  for (const sample of samples) {
    peak = Math.max(peak, Math.abs(sample));
    jump = Math.max(jump, Math.abs(sample - last));
    sum += sample;
    last = sample;
  }
  const frame = Math.round(FRAME * rate);
  const powers: number[] = [];
  for (let at = 0; at < samples.length; at += frame) {
    powers.push(powerOf(samples.subarray(at, at + frame)) / frame);
  }
  const wide = Math.round(LOUD / FRAME);
  let most = 0;
  for (let at = 0; at + wide <= powers.length; at += 5) {
    let power = 0;
    for (const one of powers.slice(at, at + wide)) power += one;
    most = Math.max(most, power / wide);
  }
  const still = powers.filter((power) => Math.sqrt(power) < SILENT).length;
  return {
    peakLevel: decibels(peak),
    rms: decibels(Math.sqrt(powerOf(samples) / samples.length)),
    loudest: decibels(Math.sqrt(most)),
    bias: sum / samples.length,
    silence: still / powers.length,
    jump,
    brightness: centreOf(samples, rate),
  };
}
