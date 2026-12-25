import type { Deed, Happening } from '@/arcade/entities/game';

import { boom, drawnOut, echoed, inTurn, shaking, slide } from '../lib/strokes';
import { type Ask, clockOf, type Cry, ways } from './ask';
import { DEATHS } from './deaths';
import { DEEDS } from './deeds';
import { TOLD } from './told';

/** What each happening adds to what it means, or sounds like by itself. */
const CRIES: Record<Exclude<Happening, 'deed'>, (ask: Ask) => Cry> = {
  end: (ask) => {
    const { meaning, isCommon, own } = ask;
    const told = TOLD[meaning](ask);
    if (isCommon || meaning === 'far') return told;
    const frames = meaning === 'plain' ? 4 : Math.max(5, 55 - 0.6 * own);
    return { ...told, burst: boom(clockOf(own), frames) };
  },
  turn: (ask) => TOLD[ask.meaning](ask),
  bring: (ask) => {
    const { meaning, own, colour } = ask;
    return meaning === 'plain'
      ? { tone: slide(own - 9, own - 4, 4, { volume: 8, colour }) }
      : TOLD[meaning](ask);
  },
  close: ({ at, colour, reached }) => ({
    tone: inTurn(
      [0, 2, 4, 7].map((step) => at(reached + step)),
      4,
      { colour },
    ),
    burst: boom(88, 6),
  }),
  tally: ({ at, leap, colour, reached }) => ({
    tone: echoed(inTurn([at(reached), at(reached + leap)], 4, { colour }), 1),
  }),
  score: ways('score', [
    ({ own, colour }) => ({
      tone: inTurn([own + 12, own + 17], 2, { volume: 9, colour }),
    }),
    ({ own, colour }) => ({
      tone: inTurn([own + 19], 3, { volume: 9, colour }),
    }),
    ({ own, colour }) => ({
      tone: slide(own + 9, own + 16, 4, { volume: 9, colour }),
    }),
  ]),
  fill: ways('fill', [
    ({ own, colour }) => ({
      tone: drawnOut(20, (share, n) => ({
        pitch: own - 7 + 19 * share + (n % 4 < 2 ? 0 : 7),
        volume: 12 - 4 * share,
        colour,
      })),
    }),
    ({ at, degree, colour }) => ({
      tone: inTurn(
        [0, 1, 2, 3, 4, 5, 6, 7].map((step) => at(degree + step)),
        2,
        { volume: 12, colour, dies: 0.2 },
      ),
    }),
    ({ own, colour }) => ({
      tone: shaking(slide(own - 5, own + 14, 22, { colour }), 3, 4),
    }),
  ]),
  fling: ways('fling', [
    ({ own, colour }) => ({
      tone: drawnOut(14, (share, n) => ({
        pitch: own + 9 * share + 7 * (1 - share) * Math.sin(n * 1.3),
        volume: 12 * (1 - 0.8 * share),
        colour,
      })),
    }),
    ({ own, colour }) => ({
      tone: slide(own - 4, own + 21, 11, { volume: 12, colour, bend: 1.8 }),
    }),
  ]),
  bounce: ({ own, colour, nth }) => ({
    tone: inTurn([own + (nth % 2) * 5], 4, { volume: 11, colour, dies: 0.8 }),
  }),
  warp: ways('warp', [
    ({ own, colour }) => ({
      tone: drawnOut(24, (share, n) => ({
        pitch: own + 24 * Math.sin(Math.PI * share) + ([0, 7, 12][n % 3] ?? 0),
        volume: 11 - 5 * share,
        colour,
      })),
    }),
    ({ own, colour }) => ({
      tone: drawnOut(22, (share, n) => ({
        pitch: own + (n % 2 === 0 ? 24 * share : 24 - 24 * share),
        volume: 11 - 5 * share,
        colour,
      })),
    }),
  ]),
  take: ({ meaning, own, at, degree, leap, colour }) => ({
    tone:
      meaning === 'bad'
        ? inTurn([own, own - 6], 4, { colour })
        : inTurn([at(degree), at(degree + 2), at(degree + leap)], 3, {
            colour,
          }),
  }),
  drop: ({ own, at, degree, colour }) => ({
    tone: inTurn([own, at(degree - 2)], 4, { volume: 11, colour }),
  }),
  scare: ways('scare', [
    ({ at, colour }) => ({
      tone: [0, 1, 2].flatMap((nth) =>
        inTurn(
          [0, 2, 4, 7, 9].map((step) => at(step + 2 * nth)),
          2,
          { colour },
        ),
      ),
    }),
    ({ own, colour }) => ({
      tone: shaking(slide(own - 12, own + 19, 34, { colour }), 4, 3),
    }),
    ({ at, colour }) => ({
      tone: inTurn([at(0), at(7), at(4), at(11), at(7), at(14)], 5, {
        colour,
        dies: 0.3,
      }),
    }),
  ]),
  flip: ways('flip', [
    ({ own, colour }) => ({
      tone: drawnOut(18, (share) => ({
        pitch: own + 10 * Math.sin(2 * Math.PI * share),
        volume: 12 - 6 * share,
        colour,
      })),
    }),
    ({ own, colour }) => ({
      tone: inTurn([own + 12, own, own + 12, own], 4, { volume: 11, colour }),
    }),
  ]),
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
  jump: ways('jump', [
    ({ own, colour }) => ({
      tone: slide(own - 7, own + 12, 10, { volume: 10, colour, bend: 0.7 }),
    }),
    ({ own, colour }) => ({
      tone: shaking(slide(own - 5, own + 7, 11, { volume: 10, colour }), 3, 3),
    }),
    ({ own, colour }) => ({
      tone: [
        ...inTurn([own - 5], 3, { volume: 10, colour }),
        ...slide(own, own + 9, 6, { volume: 10, colour }),
      ],
    }),
  ]),
  die: ways('die', DEATHS),
};

/** The cry of `what` as `ask` has it; `deed` is what the machine's button does. */
export const cryOf = (what: Happening, deed: Deed | null, ask: Ask): Cry =>
  what === 'deed' ? DEEDS[deed?.do ?? 'lay'](ask) : CRIES[what](ask);
