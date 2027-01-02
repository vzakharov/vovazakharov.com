import { chance, dyingEach } from '../../dsp';

/** Seconds one loose stone is heard shifting. */
const STONE_DIES = 0.02;

/** How loud a scrape over loose stones is at each sample in turn, `perSecond` of them giving way one by one. */
export function shifting(
  perSecond: number,
  noise: () => number,
  rate: number,
): () => number {
  const settling = dyingEach(STONE_DIES, rate);
  let loud = 1;
  return () => {
    loud *= settling;
    if (chance(noise) < perSecond / rate) loud = 0.25 + 0.75 * chance(noise);
    return loud;
  };
}
