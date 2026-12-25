import type { Deed } from '@/arcade/entities/game';

import { boom, drawnOut, shaking, slide, stepped } from '../lib/strokes';
import { type Ask, clockOf, type Cry, ways } from './ask';

/**
 * What the button sounds like by what it does. Whoever plays hears it more
 * than all the rest together, so each is short, soft and round.
 */
export const DEEDS: Record<Deed['do'], (ask: Ask) => Cry> = {
  shoot: ways('shoot', [
    ({ own, colour, rolls }) => ({
      tone: slide(own + rolls.whole('from', 14, 28), own - 4, 8, {
        volume: 10,
        colour,
        bend: 0.6,
      }),
    }),
    ({ own, colour, rolls }) => ({
      tone: slide(own + rolls.whole('from', 7, 14), own + 2, 5, {
        volume: 10,
        colour,
      }),
    }),
    () => ({ burst: slide(128, 104, 6, { volume: 10, colour: 0 }) }),
    ({ own, colour, rolls }) => ({
      tone: drawnOut(8, (share, n) => ({
        pitch: own + rolls.whole('from', 10, 22) - 20 * share - (n % 2) * 7,
        volume: 10 * (1 - 0.7 * share),
        colour,
      })),
    }),
  ]),
  lay: ({ own, colour }) => ({
    tone: slide(own - 14, own - 3, 5, { volume: 11, colour }),
  }),
  dash: () => ({ burst: slide(104, 126, 9, { volume: 10, colour: 0 }) }),
  blink: ({ own, colour }) => ({
    tone: stepped([own, own + 7, own + 14, own + 19], 2, {
      volume: 10,
      colour,
    }),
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
    tone: stepped([own, own + 7, own], 3, { volume: 10, colour }),
  }),
  hue: ({ own, colour, nth }) => ({
    tone: stepped(nth % 2 === 0 ? [own, own + 4] : [own + 4, own], 3, {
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
    tone: stepped([own + 7, own], 3, { volume: 10, colour }),
  }),
};
