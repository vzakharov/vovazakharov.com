import type { Timed } from '@/kernel/shared/typings';

import { lerp, ramp, smoothstep } from '@/scene/shared/lib/ease';

import type { Rendering } from '@/sound/shared/signal';

import {
  bubbling,
  chance,
  CYCLE,
  filterOf,
  noiseOf,
  sampling,
} from '../../dsp';

/** A room's worth of water on its way up out of something small, or back down into that, and how many seconds it takes. */
type Moved = Timed & { way: 'out' | 'in' };

/** Seconds at the end of its way down at which the last of it goes, and how many times a second that is gulped. */
const LAST = { seconds: 4.5, gulps: 5.2 };

/** How many times a second it is told how the water stands. */
const TOLD = 250;

/**
 * Water that wells up in a room until there is no more of the room over it, the
 * gurgle of it lower the deeper it is; or that goes down again, ever higher, and
 * is sucked away with a noise at the end. Told apart by `seed`.
 */
export function waterMoved(
  { way, seconds }: Moved,
  seed: number,
  rate: number,
): Rendering {
  const noise = noiseOf(seed);
  const [gurgles, mass, wash, straw] = [
    filterOf('band', rate),
    filterOf('low', rate),
    filterOf('band', rate),
    filterOf('band', rate),
  ];
  const bubbles = bubbling(noise, rate);
  const told = Math.round(rate / TOLD);
  /** How hard it runs, how high it stands, and how much of the last of it there is, each 0 to 1. */
  const now = { runs: 0, high: 0, last: 0 };
  const tell = (t: number): void => {
    const share = ramp(t, 0, seconds);
    now.high = smoothstep(0, 1, way === 'out' ? share : 1 - share);
    now.runs =
      smoothstep(0, 2.5, t) * (1 - smoothstep(seconds - 1.2, seconds, t));
    now.last =
      way === 'in' ? smoothstep(seconds - LAST.seconds, seconds - 1, t) : 0;
  };
  let gust = 0;
  return sampling(seconds, rate, (t, i) => {
    if (i % told === 0) tell(t);
    const { runs, high, last } = now;
    const white = noise();
    gust += (white - gust) * (4 / rate);
    const wavers = 1 + 20 * gust;
    if (chance(noise) * rate < runs * lerp(26, 11, high)) {
      bubbles.blow(lerp(900, 210, high ** 0.6), 0.5 + 0.5 * high);
    }
    const gulped = 0.5 + 0.5 * Math.sin(CYCLE * LAST.gulps * t);
    const sucks =
      last *
      gulped ** 2 *
      straw(white, lerp(480, 1500, last) * (1 + 0.5 * gulped), 5);
    return (
      runs *
      (0.5 * wavers * gurgles(white, lerp(620, 230, high), 1.3) +
        0.9 * high * wavers * mass(white, 120, 0.8) +
        0.16 * (1 - high) * wash(white, 2100, 0.6) +
        0.34 * bubbles.run() +
        1.3 * sucks)
    );
  });
}
