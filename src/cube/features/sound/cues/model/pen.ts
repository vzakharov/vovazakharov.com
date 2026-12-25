import {
  chance,
  dying,
  filterOf,
  noiseOf,
  ringing,
  sampled,
  type Struck,
  swell,
} from '../../dsp';

/** A pen's cap and its barrel, struck: thin, hard plastic. */
const PLASTIC: readonly Struck[] = [
  { hz: 2300, dies: 0.011, force: 0.8 },
  { hz: 4100, dies: 0.006, force: 0.5 },
];

/** Seconds a cap sticks before it gives, and is heard for in all. */
const GIVES = 0.055;
const HEARD = 0.2;

/** A pen's cap pulled off: plastic squeaking on plastic till it gives, with a snap and a dab of air. */
export function cap(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 0.92 + 0.16 * chance(noise);
  const rub = filterOf('band', rate);
  const air = filterOf('band', rate);
  return sampled(HEARD, rate, (t) => {
    const squeak = rub(noise(), tune * 2700, 3) * swell(t / GIVES);
    const snap = PLASTIC.reduce(
      (sum, mode) => sum + ringing(mode, t - GIVES, tune),
      0,
    );
    return (
      1.2 * squeak +
      snap +
      1.6 * air(noise() * dying(t - GIVES, 0.02), 540, 1.6)
    );
  });
}
