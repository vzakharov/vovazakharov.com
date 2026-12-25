import type { Deed } from '@/arcade/entities/game';

import { boom, drawnOut, inTurn, shaking, slide } from '../lib/strokes';
import { type Ask, clockOf, type Cry, ways } from './ask';

/**
 * What the button sounds like by what it does. Whoever plays hears it more
 * than all the rest together, so each is short, soft and round.
 */
export const DEEDS: Record<Deed['do'], (ask: Ask) => Cry> = {
  shoot: ways('shoot', [
    ({ own, timbre, luck: rolls }) => ({
      tone: slide(own + rolls.whole('from', 14, 28), own - 4, 8, {
        volume: 10,
        timbre,
        bend: 0.6,
      }),
    }),
    ({ own, timbre, luck: rolls }) => ({
      tone: slide(own + rolls.whole('from', 7, 14), own + 2, 5, {
        volume: 10,
        timbre,
      }),
    }),
    () => ({ burst: slide(128, 104, 6, { volume: 10, timbre: 0 }) }),
    ({ own, timbre, luck: rolls }) => ({
      tone: drawnOut(8, (share, n) => ({
        semitone: own + rolls.whole('from', 10, 22) - 20 * share - (n % 2) * 7,
        volumeStep: 10 * (1 - 0.7 * share),
        timbre,
      })),
    }),
  ]),
  lay: ({ own, timbre }) => ({
    tone: slide(own - 14, own - 3, 5, { volume: 11, timbre }),
  }),
  dash: () => ({ burst: slide(104, 126, 9, { volume: 10, timbre: 0 }) }),
  blink: ({ own, timbre }) => ({
    tone: inTurn([own, own + 7, own + 14, own + 19], 2, {
      volume: 10,
      timbre,
    }),
  }),
  blast: ({ own, timbre }) => ({
    burst: boom(clockOf(own) - 4, 20),
    tone: slide(own, own - 24, 14, { volume: 9, timbre }),
  }),
  call: ({ own, timbre }) => ({
    tone: shaking(slide(own + 7, own + 12, 14, { volume: 9, timbre }), 0.8, 4),
  }),
  flip: ({ own, timbre }) => ({
    tone: [
      ...slide(own - 5, own + 7, 5, { volume: 10, timbre }),
      ...slide(own + 7, own - 5, 5, { volume: 10, timbre }),
    ],
  }),
  swap: ({ own, timbre }) => ({
    tone: inTurn([own, own + 7, own], 3, { volume: 10, timbre }),
  }),
  hue: ({ own, timbre, repeats: nth }) => ({
    tone: inTurn(nth % 2 === 0 ? [own, own + 4] : [own + 4, own], 3, {
      volume: 10,
      timbre,
    }),
  }),
  hush: ({ own, timbre }) => ({
    tone: slide(own + 5, own - 12, 10, { volume: 9, timbre }),
  }),
  build: ({ own, timbre }) => ({
    burst: boom(clockOf(own), 3, 11),
    tone: slide(own - 12, own - 14, 4, { volume: 10, timbre }),
  }),
  drop: ({ own, timbre }) => ({
    tone: inTurn([own + 7, own], 3, { volume: 10, timbre }),
  }),
};
