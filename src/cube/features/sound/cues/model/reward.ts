import { dying, noiseOf, ringing, sampled, type Struck } from '../../dsp';

/** A coin's partials: a disc's, so no two are a harmony. */
const COIN: readonly Struck[] = [
  { hz: 2480, dies: 0.5, force: 0.4 },
  { hz: 4170, dies: 0.34, force: 0.24 },
  { hz: 5630, dies: 0.2, force: 0.14 },
];

/** Seconds from the coin's first touch on the others to its settling. */
const SETTLES = 0.075;

/** The day's cubles: one coin dropped on a few others, and nothing more. */
export function gift(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 1 + 0.04 * noise();
  const struck = (t: number, force: number, at: number): number =>
    force *
    (COIN.reduce((sum, partial) => sum + ringing(partial, t, tune * at), 0) +
      0.2 * noise() * dying(t, 0.003));
  return sampled(
    0.6,
    rate,
    (t) => struck(t, 0.55, 0.94) + struck(t - SETTLES, 0.8, 1.06),
  );
}
