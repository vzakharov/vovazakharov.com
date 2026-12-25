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

/** Fifteen bits shifted along, one fed back: 32,767 steps before they come round, or 93 where they hum. */
function shaken(): Oscillator {
  let bits = 1;
  let phase = 0;
  return (step, colour) => {
    phase += step;
    while (phase >= 1) {
      phase -= 1;
      const tap = colour >= 0.5 ? 6 : 1;
      const fed = (bits ^ (bits >> tap)) & 1;
      bits = (bits >> 1) | (fed << 14);
    }
    return (bits & 1) * 2 - 1;
  };
}

/** An oscillator of `wave`, at the start of its cycle. */
export function oscillatorOf(wave: Wave): Oscillator {
  const turn = roundabout();
  switch (wave.shape) {
    case 'pulse': {
      // Its own mean is taken off, so that a narrow one does not lean.
      return (step, colour) => (turn(step) < colour ? 2 : 0) - 2 * colour;
    }
    case 'stair': {
      return (step) => {
        const stair = Math.floor(turn(step) * 32);
        return (stair < 16 ? stair : 31 - stair) / 7.5 - 1;
      };
    }
    case 'table': {
      const { levels } = wave;
      return (step) => levels[Math.floor(turn(step) * levels.length)] ?? 0;
    }
    case 'noise': {
      return shaken();
    }
    case 'bell': {
      const { ratio, feedback } = wave;
      const shaking = roundabout();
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
