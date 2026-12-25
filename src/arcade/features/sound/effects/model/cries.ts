import type { Deed, Happening } from '@/arcade/entities/game';

import { drawnOut, echoed, shaking, slide, steps } from '../lib/strokes';
import type { Ask, Cry } from './ask';
import { diesOf } from './deaths';
import type { Meaning } from './meaning';

/** Degrees the scale is climbed by from a round's start to its aim. */
const CLIMB = 14;

/** The degree a round's progress has got to. */
const reached = (progress: number): number =>
  Math.round(CLIMB * Math.max(0, Math.min(1, progress)));

/** What a change of number sounds like by what it means, before what it was is added. */
const TOLD: Record<Meaning, (ask: Ask) => Cry> = {
  near: (ask) => {
    const { own, at, leap, colour, isCommon, nth, progress } = ask;
    const degree = reached(progress);
    if (isCommon) {
      return {
        tone: slide(at(degree + (nth % 2) * 2), at(degree + 2 + (nth % 2)), 4, {
          volume: 11,
          colour,
        }),
      };
    }
    const chime = steps([at(degree), at(degree + leap)], 4, {
      colour,
      dies: 0.3,
    });
    return {
      // What it was is said first, in its own voice.
      tone: [
        ...steps([own], 3, { colour }),
        ...chime,
        ...slide(at(degree + leap), at(degree + leap), 9, {
          volume: 9,
          colour,
        }),
      ],
    };
  },
  far: ({ own, colour }) => ({
    tone: steps([own + 1, own, own - 5], 5, { colour, dies: 0.4 }),
  }),
  good: ({ own, at, degree, leap, colour, isCommon }) => ({
    tone: isCommon
      ? slide(own, own + 5, 4, { volume: 10, colour })
      : steps([own, at(degree + leap)], 3, { colour }),
  }),
  bad: ({ own, colour }) => ({
    tone: shaking(slide(own - 3, own - 16, 20, { colour }), 1.5, 5),
  }),
  warns: ({ own, colour }) => ({
    tone: steps([own - 12, own - 6, own - 12, own - 6], 4, {
      volume: 11,
      colour,
      dies: 0.2,
    }),
  }),
  plain: ({ own, colour, nth }) => ({
    tone: slide(own - 5 + (nth % 3), own - 9, 4, { volume: 8, colour }),
  }),
};

/** A noise that falls: big from low down, small from high up. */
const boom = (clock: number, frames: number, volume = 14) =>
  slide(clock, clock - 26, frames, { volume, colour: 0 });

/** The clock of a noise for what has a pitch of its own. */
const clockOf = (own: number): number => 104 + (own - 69) * 0.9;

const DEEDS: Record<Deed['do'], (ask: Ask) => Cry> = {
  shoot: (ask) => {
    const { own, colour, rolls } = ask;
    const from = own + rolls.whole('from', 14, 28);
    return rolls.weighed<() => Cry>('shot', [
      [
        () => ({
          tone: slide(from, own - 4, 8, { volume: 10, colour, bend: 0.6 }),
        }),
        5,
      ],
      [() => ({ burst: slide(128, 104, 6, { volume: 10, colour: 0 }) }), 2],
      [
        () => ({
          tone: drawnOut(8, (share, n) => ({
            pitch: from - 22 * share - (n % 2) * 7,
            volume: 10 * (1 - 0.7 * share),
            colour,
          })),
        }),
        2,
      ],
    ])();
  },
  lay: ({ own, colour }) => ({
    tone: slide(own - 14, own - 3, 5, { volume: 11, colour }),
  }),
  dash: () => ({ burst: slide(104, 126, 9, { volume: 10, colour: 0 }) }),
  blink: ({ own, colour }) => ({
    tone: steps([own, own + 7, own + 14, own + 19], 2, { volume: 10, colour }),
  }),
  blast: ({ own, colour }) => ({
    burst: boom(clockOf(own) - 4, 20),
    tone: slide(own, own - 24, 14, { volume: 9, colour }),
  }),
  call: ({ own, colour }) => ({
    tone: shaking(slide(own + 7, own + 12, 14, { volume: 9, colour }), 0.8, 4),
  }),
  flip: ({ own, colour }) => ({
    tone: [
      ...slide(own - 5, own + 7, 5, { volume: 10, colour }),
      ...slide(own + 7, own - 5, 5, { volume: 10, colour }),
    ],
  }),
  swap: ({ own, colour }) => ({
    tone: steps([own, own + 7, own], 3, { volume: 10, colour }),
  }),
  hue: ({ own, colour, nth }) => ({
    tone: steps(nth % 2 === 0 ? [own, own + 4] : [own + 4, own], 3, {
      volume: 10,
      colour,
    }),
  }),
  hush: ({ own, colour }) => ({
    tone: slide(own + 5, own - 12, 10, { volume: 9, colour }),
  }),
  build: ({ own, colour }) => ({
    burst: boom(clockOf(own), 3, 11),
    tone: slide(own - 12, own - 14, 4, { volume: 10, colour }),
  }),
  drop: ({ own, colour }) => ({
    tone: steps([own + 7, own], 3, { volume: 10, colour }),
  }),
};

/** What each happening adds to what it means, or sounds like by itself. */
const CRIES: Record<Exclude<Happening, 'deed'>, (ask: Ask) => Cry> = {
  end: (ask) => {
    const told = TOLD[ask.meaning](ask);
    const frames = Math.max(5, 26 - 0.6 * (ask.own - 48));
    return ask.isCommon || ask.meaning === 'far'
      ? told
      : {
          ...told,
          burst: boom(clockOf(ask.own), ask.meaning === 'plain' ? 4 : frames),
        };
  },
  turn: (ask) => TOLD[ask.meaning](ask),
  bring: (ask) => TOLD[ask.meaning](ask),
  close: ({ at, colour, progress }) => ({
    tone: steps(
      [0, 2, 4, 7].map((step) => at(reached(progress) + step)),
      4,
      { colour },
    ),
    burst: boom(88, 6),
  }),
  tally: ({ at, leap, colour, progress }) => {
    const degree = reached(progress);
    return {
      tone: echoed(steps([at(degree), at(degree + leap)], 4, { colour }), 1),
    };
  },
  score: ({ own, colour }) => ({
    tone: steps([own + 12, own + 17], 2, { volume: 9, colour }),
  }),
  fill: ({ own, colour }) => ({
    tone: drawnOut(20, (share, n) => ({
      pitch: own - 7 + 19 * share + (n % 4 < 2 ? 0 : 7),
      volume: 12 - 4 * share,
      colour,
    })),
  }),
  fling: ({ own, colour }) => ({
    tone: drawnOut(14, (share, n) => ({
      pitch: own + 9 * share + 7 * (1 - share) * Math.sin(n * 1.3),
      volume: 12 * (1 - 0.8 * share),
      colour,
    })),
  }),
  bounce: ({ own, colour, nth }) => ({
    tone: slide(own + (nth % 2) * 5, own + (nth % 2) * 5, 4, {
      volume: 11,
      colour,
    }),
  }),
  warp: ({ own, colour }) => ({
    tone: drawnOut(24, (share, n) => ({
      pitch: own + 24 * Math.sin(Math.PI * share) + ([0, 7, 12][n % 3] ?? 0),
      volume: 11 - 5 * share,
      colour,
    })),
  }),
  take: ({ meaning, own, at, degree, leap, colour }) => ({
    tone:
      meaning === 'bad'
        ? steps([own, own - 6], 4, { colour })
        : steps([at(degree), at(degree + 2), at(degree + leap)], 3, { colour }),
  }),
  drop: ({ own, at, degree, colour }) => ({
    tone: steps([own, at(degree - 2)], 4, { volume: 11, colour }),
  }),
  scare: ({ at, colour }) => ({
    tone: [0, 1, 2].flatMap((nth) =>
      steps(
        [0, 2, 4, 7, 9].map((step) => at(step + 2 * nth)),
        2,
        { colour },
      ),
    ),
  }),
  flip: ({ own, colour }) => ({
    tone: drawnOut(18, (share) => ({
      pitch: own + 10 * Math.sin(2 * Math.PI * share),
      volume: 12 - 6 * share,
      colour,
    })),
  }),
  stun: (ask) => {
    if (ask.meaning === 'far') return TOLD.far(ask);
    const { own, colour, meaning } = ask;
    const from = own + (meaning === 'bad' ? -12 : 12);
    return {
      tone: drawnOut(18, (share, n) => ({
        pitch: from + (n % 4 < 2 ? 0 : 1),
        volume: 11 * (1 - 0.8 * share),
        colour,
      })),
    };
  },
  dig: ({ own, nth }) => ({
    burst: boom(clockOf(own) - 4 + 3 * (nth % 3), 3, 8),
  }),
  shove: ({ own }) => ({
    burst: drawnOut(8, (share, n) => ({
      pitch: clockOf(own) - 22 + (n % 2) * 5,
      volume: 9 * (1 - 0.6 * share),
      colour: 1,
    })),
  }),
  jump: ({ own, colour }) => ({
    tone: slide(own - 7, own + 12, 10, { volume: 10, colour, bend: 0.7 }),
  }),
  die: diesOf,
};

/** The cry of `what` as `ask` has it; `deed` is what the machine's button does. */
export const cryOf = (what: Happening, deed: Deed | null, ask: Ask): Cry =>
  what === 'deed' ? DEEDS[deed?.do ?? 'lay'](ask) : CRIES[what](ask);
