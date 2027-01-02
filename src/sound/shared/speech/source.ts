import type { Source, Voiced } from './voice';

/**
 * What goes into the throat's resonances each sample: the voiced sound at
 * `hertz` as loud as `voicing`, and air as loud as `breath`.
 */
export type Exciter = (
  hertz: number,
  voicing: number,
  breath: number,
) => number;

/** The shares of a glottal cycle the folds spend opening, then closing. */
const OPENING = 0.4;
const CLOSING = 0.16;

/**
 * The rate of airflow through the vocal folds over one cycle, `phase` on
 * `[0, 1)`: a slow rise as they open, a fall to -1 as they snap shut — the snap
 * is what rings the throat — and nothing while they stay shut.
 */
function glottal(phase: number): number {
  if (phase < OPENING) {
    return (CLOSING / OPENING) * Math.sin((Math.PI * phase) / OPENING);
  }
  if (phase < OPENING + CLOSING) {
    return -Math.sin((Math.PI / 2) * ((phase - OPENING) / CLOSING));
  }
  return 0;
}

/** How far a living throat's pitch and loudness stray from cycle to cycle. */
const JITTER = 0.012;
const SHIMMER = 0.06;

/** Hertz a torn voice's loudness shakes at, and how much of it goes. */
const TEARS_AT = 73;
const TEARS = 0.45;

/** How far every second cycle of a torn voice falls short. */
const FAILS = 0.7;

/** How hard a torn voice is pressed: what leans on its high harmonics. */
const PRESSED = 6;

/** How loud let-out air is against the voice. */
const AIR = 0.18;

/** The hertz above which a clear voice's pulses are dulled. */
const BRIGHT = 5000;

/** Whose sound is made, at how many samples a second, from which noise. */
export type Setting = Voiced & {
  sampling: number;
  random: () => number;
};

/**
 * What a source is made from. `hush` scales noise so that a band of it is as
 * loud at any sample rate: `random` is white, and white noise spreads over
 * however many hertz the rate holds.
 */
type Making = Setting & { hush: number };

/** A cycle counted in `[0, 1)` at whatever pitch each sample asks for. */
function cycle(sampling: number, turned: () => number) {
  let phase = 0;
  let stray = 1;
  return (hertz: number): number => {
    phase += (hertz * stray) / sampling;
    if (phase >= 1) {
      phase -= Math.floor(phase);
      stray = turned();
    }
    return phase;
  };
}

function throat({ voice, sampling, random, hush }: Making): Exciter {
  const { rough = 0, unsteady, airy, creaky = false } = voice;
  let loud = 1;
  let dulled = 0;
  let failing = false;
  let torn = 0;
  const turn = cycle(sampling, () => {
    failing = !failing;
    loud =
      (1 + SHIMMER * unsteady * random()) * (failing ? 1 - FAILS * rough : 1);
    return 1 + JITTER * (unsteady + 2 * rough) * random();
  });
  const dull =
    1 - Math.exp((-2 * Math.PI * BRIGHT * (1 - 0.7 * airy)) / sampling);
  return (hertz, voicing, breath) => {
    const quick = creaky ? Math.max(1, voice.hertz / hertz) : 1;
    const phase = Math.min(1, turn(hertz) * quick);
    torn += (2 * Math.PI * TEARS_AT) / sampling;
    const held = 1 - TEARS * rough * (1 + Math.sin(torn));
    const before = dulled;
    dulled += dull * (glottal(phase) * loud * held - dulled);
    const pressed = dulled + PRESSED * rough * (dulled - before);
    const leak = phase < OPENING + CLOSING ? airy : 0.3 * airy;
    return (
      pressed * voicing + random() * hush * AIR * (breath + leak * voicing)
    );
  };
}

const whisper =
  ({ random, hush }: Making): Exciter =>
  (_, voicing, breath) =>
    random() * hush * AIR * 1.6 * (voicing + breath);

/** The share of a buzzer's cycle its pulse lasts. */
const DUTY = 0.1;

function buzz({ sampling, random, hush }: Making): Exciter {
  const turn = cycle(sampling, () => 1);
  return (hertz, voicing, breath) =>
    (turn(hertz) < DUTY ? 1 : -DUTY / (1 - DUTY)) * 0.5 * voicing +
    random() * hush * AIR * breath;
}

/** What each source puts into the resonances; a whistle has none to excite. */
export const EXCITERS: Record<
  Exclude<Source, 'whistle'>,
  (making: Making) => Exciter
> = {
  throat,
  whisper,
  buzz,
};
