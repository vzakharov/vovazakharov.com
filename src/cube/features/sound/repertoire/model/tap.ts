import { lerp, ramp, smoothstep } from '@/scene/shared/lib/ease';

import type { Rendering } from '@/sound/shared/signal';

import {
  chance,
  CYCLE,
  dying,
  dyingEach,
  filterOf,
  noiseOf,
  ringing,
  sampling,
  type Struck,
} from '../../dsp';

/**
 * When what happens at a basin happens, in seconds from the tap being pressed:
 * it `brims`, runs over its lip into a vessel held under that from `over` on,
 * the tap `shuts`, and by `still` the last of it has dripped.
 */
export type Running = Record<'brims' | 'over' | 'shuts' | 'still', number>;

/** Metres a second sound goes at, and how much of a vessel's air is over its rim. */
const SOUND = 343;
const PAST_RIM = 0.035;

/** How deep the air in the vessel is, in metres, empty and as it runs over. */
const AIR = { empty: 0.29, full: 0.025 };

/** The lowest note the air in a vessel answers with, that being `full` of water. */
const airOf = (full: number): number =>
  SOUND / (4 * (lerp(AIR.empty, AIR.full, full) + PAST_RIM));

/** Bubbles sounding at once at most: an old one is done by then. */
const VOICES = 10;

/** Air caught under falling water: each bubble a note, going up as it shrinks. */
function bubbling(noise: () => number, rate: number) {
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

/** A bare basin, struck by the first of the water. */
const BASIN: readonly Struck[] = [
  { hz: 640, dies: 0.16, force: 0.5 },
  { hz: 1130, dies: 0.11, force: 0.4 },
  { hz: 1870, dies: 0.07, force: 0.3 },
];

/** The knob going in, and coming back out by itself. */
const KNOB: readonly Struck[] = [
  { hz: 310, dies: 0.05, force: 0.6 },
  { hz: 2150, dies: 0.02, force: 0.35 },
];

const struck = (modes: readonly Struck[], t: number, tune = 1): number =>
  modes.reduce((sum, mode) => sum + ringing(mode, t, tune), 0);

/** How many times a second it is told how the water stands. */
const TOLD = 250;

/** Seconds the last drops go on falling for, and how long the whole of it lasts. */
const DRIPS_FOR = 6;
export const tapLasts = ({ still }: Running): number => still + DRIPS_FOR;

/** Drops left to fall once the last of the water has run over. */
const DROPS = 6;

/**
 * A tap run into a basin until that runs over into a vessel held under its
 * lip: spatter on the bare china, a deeper gurgle the fuller it is, and then
 * the vessel's own note, going up ever faster as the air in it gives out. Told
 * apart by `seed`; a second of it is one of the clock's.
 */
export function tapRunning(
  running: Running,
  seed: number,
  rate: number,
): Rendering {
  const { brims, over, shuts, still } = running;
  const noise = noiseOf(seed);
  const [spray, slosh, fall] = [
    filterOf('high', rate),
    filterOf('band', rate),
    filterOf('band', rate),
  ];
  // The air in a vessel shut at one end answers at its note and at odd times it.
  const air = [1, 3, 5].map((times) => ({
    times,
    force: 2.4 / times ** 0.7,
    through: filterOf('band', rate),
  }));
  const pool = bubbling(noise, rate);
  const vessel = bubbling(noise, rate);
  const spatter = { since: 1, loud: 0, tune: 1 };
  const drips = Array.from({ length: DROPS }, (_, nth) => {
    const share = (nth + 0.6 * chance(noise)) / DROPS;
    return lerp(shuts + 1.6, still + DRIPS_FOR - 1, share ** 0.8);
  });
  /** How hard the tap runs and the basin runs over, 0 to 1, and how full that is, and the vessel. */
  const now = { runs: 0, spills: 0, high: 0, full: 0, note: airOf(0) };
  const told = Math.round(rate / TOLD);
  const tell = (t: number): void => {
    const shutting = smoothstep(shuts, shuts + 0.3, t);
    now.runs = smoothstep(0, 0.12, t) * (1 - shutting);
    now.high = ramp(t, 0.4, brims);
    now.spills =
      ramp(t, over - 1, over + 0.6) * (1 - smoothstep(shuts, shuts + 1.8, t));
    now.full = ramp(t, over, shuts + 1.5);
    now.note = airOf(now.full);
  };
  let nextDrip = 0;
  let gust = 0;
  return sampling(tapLasts(running), rate, (t, i) => {
    if (i % told === 0) tell(t);
    const { runs, spills, high, full, note } = now;
    const white = noise();
    gust += (white - gust) * (5 / rate);
    const wavers = 1 + 22 * gust;

    // The first of it falls on bare china, and none once there is a pool.
    const bare = runs * (1 - ramp(high, 0.1, 0.34));
    let china = 0;
    if (bare > 0) {
      if (chance(noise) < (130 * bare) / rate) {
        spatter.since = 0;
        spatter.loud = 0.2 + 0.8 * chance(noise) ** 2;
        spatter.tune = 0.9 + 0.2 * chance(noise);
      }
      spatter.since += 1 / rate;
      china = bare * spatter.loud * struck(BASIN, spatter.since, spatter.tune);
    }

    const luck = chance(noise) * rate;
    // What is left in the basin goes down its drain in no hurry.
    const drains = t > shuts ? dying(t - shuts, 9) : 0;
    if (luck < (drains > 0 ? 14 * drains : runs * lerp(18, 60, high))) {
      pool.blow(lerp(1500, 520, high), 0.5 + 0.4 * high);
    }
    if (spills > 0.4 && luck > rate - 34) vessel.blow(note * 1.5, 0.8);
    if (t >= (drips[nextDrip] ?? Infinity)) {
      nextDrip += 1;
      vessel.blow(1250, 2.6);
    }

    const stream = runs * wavers * 0.3 * spray(white, 3800, 0.6);
    const gurgle =
      runs * wavers * (0.4 + high) * slosh(white, 560 - 240 * high, 1.2);
    const poured = spills * wavers * 0.34 * fall(white, 900 + 1500 * full, 0.7);
    const into = 0.5 * white * spills + 0.9 * vessel.run();
    let answers = 0;
    for (const { times, force, through } of air) {
      answers += force * through(into, times * note, 9);
    }
    const isKnob = t < 0.2 || (t > shuts && t < shuts + 0.2);
    const knob = isKnob ? struck(KNOB, t) + 0.8 * struck(KNOB, t - shuts) : 0;
    return (
      0.55 *
      (stream +
        0.7 * china +
        0.5 * (1 - 0.4 * spills) * gurgle +
        0.42 * pool.run() * Math.max(runs, 0.6 * drains) +
        poured +
        answers +
        0.25 * into +
        0.7 * knob)
    );
  });
}
