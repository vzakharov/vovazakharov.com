import { chance, CYCLE, dyingEach, type Struck } from './dsp';

/** Bubbles sounding at once at most: an old one is done by then. */
const VOICES = 10;

/** Air caught under falling water: each bubble a note, going up as it shrinks. */
export function bubbling(noise: () => number, rate: number) {
  type Bubble = Struck & { cycles: number };
  const sounding: Bubble[] = [];
  const rises = 1 + 6 / rate;
  return {
    /** Another one, of a note about `hz` high. */
    blow: (hz: number, loud: number): void => {
      sounding.push({
        cycles: 0,
        hz: hz * 2 ** (1.1 * noise()),
        force: loud * (0.25 + 0.75 * chance(noise) ** 2),
        dies: dyingEach(0.03 + 0.08 * chance(noise), rate),
      });
      if (sounding.length > VOICES) sounding.shift();
    },
    run: (): number => {
      let sum = 0;
      for (const bubble of sounding) {
        bubble.cycles += bubble.hz / rate;
        bubble.hz *= rises;
        bubble.force *= bubble.dies;
        sum += bubble.force * Math.sin(CYCLE * bubble.cycles);
      }
      return sum;
    },
  };
}
