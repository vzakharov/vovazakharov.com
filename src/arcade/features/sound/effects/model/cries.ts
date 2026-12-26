import type { Deed, Happening } from '@/arcade/entities/game';

import { boom, drawnOut, echoed, inTurn, shaking, slide } from '../lib/strokes';
import { type Ask, clockOf, type Cry, ways } from './ask';
import { DEATHS } from './deaths';
import { DEEDS } from './deeds';
import { TOLD } from './told';

/** Frames a way in or out of a door is sounded, of which it takes a few more. */
const THROUGH = 48;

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
    const { meaning, own, timbre } = ask;
    return meaning === 'plain'
      ? { tone: slide(own - 9, own - 4, 4, { volume: 8, timbre }) }
      : TOLD[meaning](ask);
  },
  close: ({ at, timbre, climbed }) => ({
    tone: inTurn(
      [0, 2, 4, 7].map((step) => at(climbed + step)),
      4,
      { timbre },
    ),
    burst: boom(88, 6),
  }),
  tally: ({ at, leaps, timbre, climbed }) => ({
    tone: echoed(inTurn([at(climbed), at(climbed + leaps)], 4, { timbre }), 1),
  }),
  score: ways('score', [
    ({ own, timbre }) => ({
      tone: inTurn([own + 12, own + 17], 2, { volume: 9, timbre }),
    }),
    ({ own, timbre }) => ({
      tone: inTurn([own + 19], 3, { volume: 9, timbre }),
    }),
    ({ own, timbre }) => ({
      tone: slide(own + 9, own + 16, 4, { volume: 9, timbre }),
    }),
  ]),
  fill: ways('fill', [
    ({ own, timbre }) => ({
      tone: drawnOut(20, (share, n) => ({
        semitone: own - 7 + 19 * share + (n % 4 < 2 ? 0 : 7),
        volumeStep: 12 - 4 * share,
        timbre,
      })),
    }),
    ({ at, scaleDegree, timbre }) => ({
      tone: inTurn(
        [0, 1, 2, 3, 4, 5, 6, 7].map((step) => at(scaleDegree + step)),
        2,
        { volume: 12, timbre, dies: 0.2 },
      ),
    }),
    ({ own, timbre }) => ({
      tone: shaking(slide(own - 5, own + 14, 22, { timbre }), 3, 4),
    }),
  ]),
  fling: ways('fling', [
    ({ own, timbre }) => ({
      tone: drawnOut(14, (share, n) => ({
        semitone: own + 9 * share + 7 * (1 - share) * Math.sin(n * 1.3),
        volumeStep: 12 * (1 - 0.8 * share),
        timbre,
      })),
    }),
    ({ own, timbre }) => ({
      tone: slide(own - 4, own + 21, 11, { volume: 12, timbre, bend: 1.8 }),
    }),
  ]),
  bounce: ({ own, timbre, repeats: nth }) => ({
    tone: inTurn([own + (nth % 2) * 5], 4, { volume: 11, timbre, dies: 0.8 }),
  }),
  warp: ways('warp', [
    ({ own, timbre }) => ({
      tone: drawnOut(24, (share, n) => ({
        semitone:
          own + 24 * Math.sin(Math.PI * share) + ([0, 7, 12][n % 3] ?? 0),
        volumeStep: 11 - 5 * share,
        timbre,
      })),
    }),
    ({ own, timbre }) => ({
      tone: drawnOut(22, (share, n) => ({
        semitone: own + (n % 2 === 0 ? 24 * share : 24 - 24 * share),
        volumeStep: 11 - 5 * share,
        timbre,
      })),
    }),
  ]),
  // Down a well, for as long as the way in takes.
  enter: ({ own, timbre }) => ({
    tone: drawnOut(THROUGH, (share, n) => ({
      semitone: own + 19 - 31 * share + ([0, 7, 12][n % 3] ?? 0),
      volumeStep: 13 - 4 * share,
      timbre,
    })),
  }),
  // And up out of it again.
  leave: ({ own, timbre }) => ({
    tone: drawnOut(THROUGH, (share, n) => ({
      semitone: own - 12 + 31 * share + ([0, 7, 12][n % 3] ?? 0),
      volumeStep: 9 + 4 * share,
      timbre,
    })),
  }),
  take: ({ meaning, own, at, scaleDegree, leaps, timbre }) => ({
    tone:
      meaning === 'bad'
        ? inTurn([own, own - 6], 4, { timbre })
        : inTurn(
            [at(scaleDegree), at(scaleDegree + 2), at(scaleDegree + leaps)],
            3,
            {
              timbre,
            },
          ),
  }),
  drop: ({ own, at, scaleDegree, timbre }) => ({
    tone: inTurn([own, at(scaleDegree - 2)], 4, { volume: 11, timbre }),
  }),
  scare: ways('scare', [
    ({ at, timbre }) => ({
      tone: [0, 1, 2].flatMap((nth) =>
        inTurn(
          [0, 2, 4, 7, 9].map((step) => at(step + 2 * nth)),
          2,
          { timbre },
        ),
      ),
    }),
    ({ own, timbre }) => ({
      tone: shaking(slide(own - 12, own + 19, 34, { timbre }), 4, 3),
    }),
    ({ at, timbre }) => ({
      tone: inTurn([at(0), at(7), at(4), at(11), at(7), at(14)], 5, {
        timbre,
        dies: 0.3,
      }),
    }),
  ]),
  flip: ways('flip', [
    ({ own, timbre }) => ({
      tone: drawnOut(18, (share) => ({
        semitone: own + 10 * Math.sin(2 * Math.PI * share),
        volumeStep: 12 - 6 * share,
        timbre,
      })),
    }),
    ({ own, timbre }) => ({
      tone: inTurn([own + 12, own, own + 12, own], 4, { volume: 11, timbre }),
    }),
  ]),
  stun: (ask) => {
    if (ask.meaning === 'far') return TOLD.far(ask);
    const { own, timbre, meaning } = ask;
    const from = own + (meaning === 'bad' ? -12 : 12);
    return {
      tone: drawnOut(18, (share, n) => ({
        semitone: from + (n % 4 < 2 ? 0 : 1),
        volumeStep: 11 * (1 - 0.8 * share),
        timbre,
      })),
    };
  },
  dig: ({ own, repeats: nth }) => ({
    burst: boom(clockOf(own) - 4 + 3 * (nth % 3), 3, 8),
  }),
  shove: ({ own }) => ({
    burst: drawnOut(8, (share, n) => ({
      semitone: clockOf(own) - 22 + (n % 2) * 5,
      volumeStep: 9 * (1 - 0.6 * share),
      timbre: 1,
    })),
  }),
  jump: ways('jump', [
    ({ own, timbre }) => ({
      tone: slide(own - 7, own + 12, 10, { volume: 10, timbre, bend: 0.7 }),
    }),
    ({ own, timbre }) => ({
      tone: shaking(slide(own - 5, own + 7, 11, { volume: 10, timbre }), 3, 3),
    }),
    ({ own, timbre }) => ({
      tone: [
        ...inTurn([own - 5], 3, { volume: 10, timbre }),
        ...slide(own, own + 9, 6, { volume: 10, timbre }),
      ],
    }),
  ]),
  die: ways('die', DEATHS),
};

/** The cry of `what` as `ask` has it; `deed` is what the machine's button does. */
export const cryOf = (what: Happening, deed: Deed | null, ask: Ask): Cry =>
  what === 'deed' ? DEEDS[deed?.do ?? 'lay'](ask) : CRIES[what](ask);
