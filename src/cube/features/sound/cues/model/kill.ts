import {
  dying,
  filterOf,
  noiseOf,
  ringing,
  sampled,
  type Struck,
} from '../../dsp';

/** A hollow figure's weight arriving all at once. */
const FALLEN: readonly Struck[] = [
  { hz: 47, dies: 0.5, force: 1 },
  { hz: 233, dies: 0.2, force: 0.5 },
  { hz: 611, dies: 0.12, force: 0.4 },
  { hz: 1130, dies: 0.07, force: 0.3 },
];

/** Seconds until everything stops, mid-ring. */
const KILL_SECONDS = 0.46;

/**
 * What the player last hears: the figure's whole weight, its shell cracking
 * against them twice more, and then not a fade but nothing at all.
 */
export function kill(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 1 + 0.05 * noise();
  const shell = filterOf('band', rate);
  const blows = [
    { at: 0, force: 1.5 },
    { at: 0.085 + 0.01 * noise(), force: 0.8 },
    { at: 0.15 + 0.015 * noise(), force: 1 },
  ];
  return sampled(KILL_SECONDS, rate, (t) => {
    let hit = 0;
    let crack = 0;
    for (const { at, force } of blows) {
      crack += force * dying(t - at, 0.05);
      for (const mode of FALLEN) hit += force * ringing(mode, t - at, tune);
    }
    return hit + 1.8 * shell(noise() * crack, 1900, 0.5);
  });
}
