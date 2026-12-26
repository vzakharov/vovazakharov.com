import type { Wave } from '../model/track';

/**
 * The next sample of a wave, about [-1, 1], `step` of a cycle on from the last
 * one, in the colour its row says.
 */
type Oscillator = (step: number, colour: number) => number;

const CYCLE = 2 * Math.PI;

/** A phase that goes round, on [0, 1). */
function roundabout(): (step: number) => number {
  let phase = 0;
  return (step) => {
    phase += step;
    phase -= Math.floor(phase);
    return phase;
  };
}

/**
 * A wave of flat levels, by its `area` up to a phase: each sample is the mean
 * of what the wave does within it, which a corner hardly folds back from. The
 * area of a whole cycle is 0, so that no wave leans.
 */
function level(area: (phase: number, colour: number) => number): Oscillator {
  const turn = roundabout();
  let phase = 0;
  return (step, colour) => {
    const from = phase;
    phase = turn(step);
    return (area(phase, colour) - area(from, colour)) / step;
  };
}

/** The area of a cycle that is `levels`, one after another. */
function areaOf(levels: readonly number[]): (phase: number) => number {
  const { length } = levels;
  const mean = levels.reduce((sum, one) => sum + one, 0) / length;
  const areas = [0];
  for (const one of levels) {
    areas.push((areas.at(-1) ?? 0) + (one - mean) / length);
  }
  return (phase) => {
    const at = Math.floor(phase * length);
    const from = areas[at] ?? 0;
    return from + (phase * length - at) * ((areas[at + 1] ?? 0) - from);
  };
}

const STAIRS = Array.from(
  { length: 32 },
  (_, n) => (n < 16 ? n : 31 - n) / 7.5 - 1,
);

/** Fifteen bits shifted along, one fed back: 32,767 steps before they come round, or 93 where they hum. */
function shaken(): Oscillator {
  let bits = 1;
  let phase = 0;
  return (step, colour) => {
    let left = step;
    let area = 0;
    while (phase + left >= 1) {
      area += (bits & 1) * (1 - phase);
      left -= 1 - phase;
      phase = 0;
      const fed = (bits ^ (bits >> (colour >= 0.5 ? 6 : 1))) & 1;
      bits = (bits >> 1) | (fed << 14);
    }
    area += (bits & 1) * left;
    phase += left;
    return (2 * area) / step - 1;
  };
}

/** An oscillator of `wave`, at the start of its cycle. */
export function oscillatorOf(wave: Wave): Oscillator {
  switch (wave.shape) {
    case 'pulse': {
      return level(
        (phase, wide) => 2 * Math.min(phase, wide) - 2 * wide * phase,
      );
    }
    case 'stair': {
      return level(areaOf(STAIRS));
    }
    case 'table': {
      return level(areaOf(wave.levels));
    }
    case 'noise': {
      return shaken();
    }
    case 'bell': {
      const { ratio, feedback } = wave;
      const [turn, shaking] = [roundabout(), roundabout()];
      let last = 0;
      return (step, colour) => {
        last = Math.sin(CYCLE * shaking(step * ratio) + feedback * last);
        return Math.sin(CYCLE * turn(step) + colour * last);
      };
    }
    default: {
      throw new TypeError(`Not a wave: ${String(wave satisfies never)}`);
    }
  }
}
