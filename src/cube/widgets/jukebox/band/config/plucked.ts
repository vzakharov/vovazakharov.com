import { FIDDLE } from '../lib/bodies';
import type { Plucked } from '../lib/kinds';

const plucked = (own: globalThis.Partial<Plucked>): Plucked => ({
  way: 'plucked',
  body: [],
  stops: 0.2,
  brightTo: 3000,
  pluckedAt: 0.2,
  rings: 3,
  dulls: 0.4,
  courses: [0],
  ...own,
});

/** The box a guitar's amplifier stands in, where it thumps. */
const CABINET: Plucked['body'] = [
  [112, 2.6, 60],
  [230, 1.1, 130],
];

const GUITAR = [
  [105, 1.6, 40],
  [210, 1.1, 60],
  [420, 0.5, 120],
] as const;

/** What is plucked, picked or strummed, with an amplifier or without one. */
export const PLUCKED = {
  'nylon guitar': plucked({ brightTo: 2200, pluckedAt: 0.28, body: GUITAR }),
  'steel guitar': plucked({
    brightTo: 6500,
    pluckedAt: 0.13,
    rings: 5,
    dulls: 0.28,
    body: GUITAR,
  }),
  'twelve strings': plucked({
    brightTo: 7000,
    pluckedAt: 0.11,
    rings: 4.5,
    dulls: 0.28,
    courses: [0, 1207],
    body: GUITAR,
  }),
  'muted guitar': plucked({ brightTo: 1500, rings: 0.45, dulls: 0.5 }),
  // A root, its fifth and its octave: a note of it is a chord.
  'power chords': plucked({
    brightTo: 3800,
    pluckedAt: 0.12,
    rings: 7,
    dulls: 0.3,
    courses: [0, 702, 1200],
    amp: { pushed: 16, box: [85, 4600] },
    body: CABINET,
    stops: 0.07,
  }),
  // The same, with the side of a hand on the strings.
  'palm mutes': plucked({
    brightTo: 2300,
    pluckedAt: 0.1,
    rings: 0.4,
    dulls: 0.5,
    courses: [0, 702],
    amp: { pushed: 20, box: [75, 4200] },
    body: CABINET,
    stops: 0.05,
  }),
  'lead guitar': plucked({
    brightTo: 4200,
    pluckedAt: 0.16,
    rings: 9,
    dulls: 0.26,
    amp: { pushed: 22, box: [180, 4400], vibrato: [5.6, 22, 0.22] },
    stops: 0.1,
  }),
  banjo: plucked({
    brightTo: 7500,
    pluckedAt: 0.07,
    rings: 0.9,
    dulls: 0.3,
    body: [
      [520, 1.8, 180],
      [1050, 1, 300],
    ],
  }),
  mandolin: plucked({
    brightTo: 6500,
    pluckedAt: 0.12,
    rings: 1.5,
    dulls: 0.34,
    courses: [-3, 4],
    body: [
      [390, 1.2, 90],
      [900, 0.7, 200],
    ],
  }),
  harp: plucked({
    stops: 1.6,
    brightTo: 3200,
    pluckedAt: 0.42,
    rings: 4,
    dulls: 0.36,
  }),
  harpsichord: plucked({
    brightTo: 9500,
    pluckedAt: 0.06,
    rings: 2.6,
    dulls: 0.22,
    courses: [0, 1200],
  }),
  zither: plucked({
    stops: 1.2,
    brightTo: 5200,
    pluckedAt: 0.1,
    rings: 3,
    dulls: 0.3,
    body: [[620, 0.9, 140]],
  }),
  pizzicato: plucked({
    brightTo: 1900,
    pluckedAt: 0.3,
    rings: 0.6,
    dulls: 0.46,
    courses: [-6, 5],
    body: FIDDLE,
  }),
  'upright bass': plucked({
    brightTo: 900,
    pluckedAt: 0.33,
    rings: 1.6,
    dulls: 0.42,
    body: [
      [70, 1, 40],
      [190, 0.7, 70],
    ],
  }),
  'electric bass': plucked({
    brightTo: 1900,
    pluckedAt: 0.18,
    rings: 4,
    dulls: 0.4,
  }),
  'picked bass': plucked({
    brightTo: 3600,
    pluckedAt: 0.1,
    rings: 3,
    dulls: 0.34,
    amp: { pushed: 3.5, box: [38, 3200] },
    stops: 0.06,
  }),
  'muted bass': plucked({
    brightTo: 800,
    pluckedAt: 0.2,
    rings: 0.5,
    dulls: 0.5,
  }),
} as const satisfies Record<string, Plucked>;
