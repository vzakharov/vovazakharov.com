import { clamp01, smoothstep } from '@/scene/shared/lib/ease';

import type { Rendering } from '@/cube/shared/lib/rendering';

import { type Dice, diceOf, rollsUnder, span } from './chance';
import { noise } from './filter';
import { cleared, evened, folds, mouth, wander } from './strain';

/** What a throat that screams is, whatever it screams. */
type Screamer = {
  /** The pitch its screams are held about, in hertz. */
  screamsAt: number;
  /** Its size, as a scale on the resonances above the vowel's two. */
  throat: number;
  /** How far its folds are past holding a note, 0 to 1. */
  torn: number;
  /** How hard the throat is overloaded. */
  drive: number;
};

/** How loud a scream is at its loudest. */
const LOUDEST = 0.58;

/** Semitones a voice breaks by: to half its pitch, or up out of its range. */
const BREAKS = [-12, -7, 5, 7, 12] as const;

/** How often a throat is told anew what to do, in seconds. */
const TICK = 0.001;

/**
 * A scream no word is in: the air snatched, the throat forced open, one cry
 * held until it tears, sometimes choked on, and what is left of the breath.
 * Every length, height, break and tear of it is rolled.
 */
function howling(
  { screamsAt, throat, torn, drive }: Screamer,
  dice: Dice,
  rate: number,
): Rendering {
  const random = noise(Math.floor(dice('noise') * 2 ** 32));
  const gasps = span(0.1, 0.34, dice('gasp'));
  const holds = span(0.8, 2.15, dice('holds'));
  const height = span(0, 9, dice('height'));
  const attack = span(0.03, 0.22, dice('attack'));
  const from = -span(6, 14, dice('from'));
  const peak = span(0.12, 0.75, dice('peak'));
  const failsAt = span(0.4, 0.75, dice('fails'));
  const falls = span(1, 18, dice('falls'));
  const sobs = dice('sobs') < 0.35 ? span(5, 8, dice('sobs/rate')) : 0;
  const chokes = dice('chokes') < 0.35;
  const chokesAt = span(0.2, 0.55, dice('chokes/at')) * holds;
  const chokesFor = span(0.05, 0.14, dice('chokes/for'));
  const after = span(-5, 5, dice('chokes/after'));
  const breaks = Array.from(
    { length: Math.floor(3 * dice('breaks')) },
    (_, n) => {
      const own = (name: string) => dice(`break/${String(n)}/${name}`);
      return {
        at: span(0.15, 0.95, own('at')) * holds,
        lasts: span(0.04, 0.16, own('lasts')),
        by: BREAKS[Math.floor(BREAKS.length * own('by'))] ?? 0,
      };
    },
  );

  const folded = folds(rate, random);
  const strain = { beating: 0, wild: 0, halved: 0, gusts: 0 };
  const jaws = mouth(rate, throat);
  const even = evened(rate);
  const slow = wander(4, random);
  const quick = wander(19, random);
  const wilds = wander(3.5, random);
  const halves = wander(2.5, random);
  const jaw = wander(3, random);

  const samples = new Float32Array(Math.round((gasps + holds + 0.12) * rate));
  const tick = Math.round(TICK * rate);
  let loud = 0;
  let aimed = 0;
  const clears = [cleared(rate), cleared(rate)];

  const steer = (seconds: number): void => {
    const t = seconds - gasps;
    const along = t / holds;
    const failing = smoothstep(failsAt, 1, along);
    const broken = breaks.find(({ at, lasts }) => t >= at && t < at + lasts);
    const trembles = slow(TICK) * 1.6 + quick(TICK) * (0.5 + 1.6 * failing);
    const semitones =
      from * (1 - smoothstep(0, attack, t)) +
      height *
        Math.sin(Math.PI * clamp01(along) ** (Math.log(0.5) / Math.log(peak))) +
      trembles +
      (chokes ? after * smoothstep(0, chokesFor, t - chokesAt) : 0) +
      (broken?.by ?? 0) -
      falls * failing ** 1.5;
    const wild = clamp01(
      torn * (0.75 + 0.6 * wilds(TICK)) +
        (broken ? 0.35 : 0) +
        0.45 * failing +
        0.4 * (1 - smoothstep(0, 2 * attack, t)),
    );
    const halved = clamp01(1.6 * halves(TICK) + 0.5 * torn - 0.2);
    const gasping = t < 0;
    const opened = gasping
      ? 0.35
      : smoothstep(-0.02, attack, t) - 0.25 * failing;
    const jawed = jaw(TICK);
    const uneven = quick(0);
    const choking = chokes && t > chokesAt && t < chokesAt + chokesFor;
    strain.beating = screamsAt * 2 ** (semitones / 12);
    strain.wild = wild;
    strain.halved = halved;
    strain.gusts = 0.05 + 0.3 * failing;
    jaws.shape(opened, jawed);
    aimed = gasping
      ? 0.16 * Math.sin((Math.PI * seconds) / gasps) ** 0.7
      : smoothstep(0, 0.04, t) *
        (1 - smoothstep(0.8, 1.05, along)) *
        (choking ? 0.08 : 1) *
        (1 - 0.35 * failing) *
        (1 + 0.25 * failing * uneven) *
        (1 -
          0.7 *
            failing *
            (sobs > 0 && Math.sin(2 * Math.PI * sobs * t) > 0.1 ? 1 : 0));
  };

  let done = 0;
  return {
    rate,
    samples,
    render: (count) => {
      const upTo = Math.min(samples.length, done + count);
      for (; done < upTo; done += 1) {
        if (done % tick === 0) steer(done / rate);
        const gasping = done < gasps * rate;
        const raw = gasping ? random() : folded(strain);
        loud += (aimed - loud) * (200 / rate);
        let bitten = Math.tanh(0.5 * drive * even(jaws.run(raw)));
        for (const clear of clears) bitten = clear(bitten);
        samples[done] = LOUDEST * loud * bitten;
      }
      return done === samples.length;
    },
  };
}

/** The throat a mannequin has all its life: its `dice` know nothing of the turn. */
function screamerOf(dice: Dice): Screamer {
  return {
    screamsAt: span(245, 330, dice('pitch')),
    throat: span(0.86, 0.98, dice('tract')),
    torn: span(0.3, 0.5, dice('torn')),
    drive: span(1.2, 1.6, dice('drive')),
  };
}

/** The scream the mannequin rolled from `seed` has for its `turn`. */
export function screamOf(seed: number, turn: number, rate: number): Rendering {
  const dice = rollsUnder(diceOf(seed), 'howl');
  return howling(
    screamerOf(rollsUnder(dice, 'throat')),
    rollsUnder(dice, String(turn)),
    rate,
  );
}
