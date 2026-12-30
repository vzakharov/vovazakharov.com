import type { Held, Partial, Plucked, Struck, Voice } from '../lib/kinds';

const falling = (by: number) => (nth: number) => nth ** -by;
/** The odd harmonics as they fall, and `even` of the others. */
const oddly = (by: number, even: number) => (nth: number) =>
  (nth % 2 === 1 ? 1 : even) * nth ** -by;

const held = (own: globalThis.Partial<Held>): Held => ({
  way: 'held',
  harmonics: falling(1.2),
  body: [],
  stops: 0.12,
  speaks: 0.06,
  vibrato: [5.2, 12, 0.35],
  breath: [0, 3000],
  players: [0],
  ...own,
});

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

const struck = (
  partials: Struck['partials'],
  own: globalThis.Partial<Struck>,
): Struck => ({
  way: 'struck',
  body: [],
  stops: 0.25,
  knock: [0, 2000, 0.01],
  partials,
  ...own,
});

/** The box a guitar's amplifier stands in, where it thumps. */
const CABINET: Plucked['body'] = [
  [112, 2.6, 60],
  [230, 1.1, 130],
];

/** A bar or a tine: the same few partials at any pitch, higher ones ringing shorter. */
const bar =
  (...partials: readonly Partial[]): Struck['partials'] =>
  (hertz) =>
    partials.map(([ratio, loud, rings]) => [
      ratio,
      loud,
      rings * Math.min(1.6, (330 / hertz) ** 0.5),
    ]);

/** Stiff strings under a hammer, two to a note: `soft` is how much of the top it leaves out. */
const hammered =
  (soft: number, rings: number): Struck['partials'] =>
  (hertz) => {
    const stiff = 0.0003 * (hertz / 262) ** 1.4;
    const count = Math.min(26, Math.floor(9000 / hertz));
    const long = rings * (262 / hertz) ** 0.6;
    return Array.from({ length: count }, (_, n) => n + 1).flatMap((nth) => {
      const ratio = nth * Math.sqrt(1 + stiff * nth * nth);
      const loud =
        nth ** -soft * Math.abs(Math.sin(Math.PI * nth * 0.12)) * 2.4;
      const lasts = long / (1 + 0.24 * nth);
      return [
        [ratio * 0.9997, loud, lasts],
        [ratio * 1.0005, loud * 0.6, lasts * 0.35],
      ] as const;
    });
  };

const GUITAR = [
  [105, 1.6, 40],
  [210, 1.1, 60],
  [420, 0.5, 120],
] as const;
const FIDDLE = [
  [290, 0.8, 80],
  [480, 1, 120],
  [1100, 0.7, 400],
  [2600, 1.1, 700],
] as const;

/** What a player of the band may have in their hands. */
export const INSTRUMENTS = {
  piano: struck(hammered(0.9, 7), { knock: [0.05, 900, 0.02] }),
  'felt piano': struck(hammered(1.9, 5), { knock: [0.12, 500, 0.03] }),
  'tack piano': struck(
    (hertz) =>
      hammered(
        0.45,
        5,
      )(hertz).flatMap(([ratio, loud, rings]) => [
        [ratio, loud, rings] as const,
        [ratio * 1.006, loud * 0.8, rings] as const,
      ]),
    { knock: [0.12, 3200, 0.008] },
  ),
  'toy piano': struck(
    bar([1, 1, 1.6], [2.76, 0.4, 0.9], [5.4, 0.35, 0.5], [8.9, 0.18, 0.25]),
    { stops: 0.9, knock: [0.25, 2600, 0.012] },
  ),
  'electric piano': struck(
    bar(
      [1, 1, 5],
      [2, 0.28, 2.6],
      [3, 0.09, 1.4],
      [7.1, 0.16, 0.35],
      [14.3, 0.07, 0.12],
    ),
    { knock: [0.05, 1200, 0.01], trembles: [4.6, 0.22], drive: 1.6 },
  ),
  'reed piano': struck(
    bar([1, 1, 3.4], [2, 0.55, 2.4], [3, 0.42, 1.8], [4, 0.2, 1], [5, 0.16, 1]),
    { knock: [0.08, 1500, 0.01], trembles: [5.6, 0.3], drive: 2.6 },
  ),
  celesta: struck(bar([1, 1, 2.6], [4, 0.24, 1], [9.2, 0.07, 0.3]), {
    stops: 1.4,
    knock: [0.05, 2400, 0.01],
  }),
  vibraphone: struck(bar([1, 1, 5.5], [3.98, 0.2, 1.6], [10.1, 0.08, 0.3]), {
    stops: 1.2,
    knock: [0.06, 900, 0.015],
    trembles: [4.2, 0.42],
  }),
  marimba: struck(bar([1, 1, 1.2], [3.93, 0.22, 0.35], [9.3, 0.1, 0.1]), {
    knock: [0.14, 600, 0.012],
  }),
  kalimba: struck(bar([1, 1, 1.9], [5.6, 0.16, 0.4], [11.4, 0.08, 0.12]), {
    stops: 1.2,
    knock: [0.2, 1300, 0.01],
    body: [[210, 0.9, 60]],
  }),
  'steel pan': struck(
    bar([1, 1, 1.9], [2.01, 0.6, 1.3], [3.03, 0.35, 0.8], [4.1, 0.12, 0.5]),
    { stops: 0.8, knock: [0.08, 1800, 0.01], drive: 1.8 },
  ),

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
  'bass marimba': struck(bar([1, 1, 1.1], [3.9, 0.3, 0.3], [9, 0.1, 0.1]), {
    knock: [0.2, 350, 0.02],
  }),

  // A drum machine's kick held down until it is a note.
  'long kick': struck(bar([1, 1, 2.4], [2, 0.1, 0.5], [3, 0.05, 0.3]), {
    knock: [0.2, 1500, 0.006],
    drive: 3.4,
    stops: 0.09,
  }),
  // A drum machine's cowbell, which is two notes nearly a fifth apart, played as a tune.
  'tuned cowbell': struck(
    bar(
      [1, 1, 0.5],
      [1.482, 0.9, 0.5],
      [3, 0.33, 0.3],
      [4.446, 0.3, 0.3],
      [5, 0.2, 0.2],
      [7.41, 0.18, 0.2],
    ),
    { knock: [0.1, 3200, 0.004], drive: 5 },
  ),

  clarinet: held({
    harmonics: oddly(1.05, 0.12),
    body: [[1500, 0.6, 500]],
    breath: [0.02, 2600],
    vibrato: [4.8, 5, 0.6],
  }),
  flute: held({
    harmonics: (nth) => [1, 0.42, 0.16, 0.05, 0.02][nth - 1] ?? 0,
    breath: [0.09, 2400],
    speaks: 0.07,
    vibrato: [5, 14, 0.3],
  }),
  ocarina: held({
    harmonics: (nth) => [1, 0.06, 0.05][nth - 1] ?? 0,
    breath: [0.05, 1800],
    speaks: 0.05,
    vibrato: [5.4, 10, 0.4],
  }),
  whistling: held({
    harmonics: (nth) => [1, 0.03][nth - 1] ?? 0,
    breath: [0.05, 3000],
    speaks: 0.06,
    vibrato: [5.8, 26, 0.2],
  }),
  'muted trumpet': held({
    harmonics: falling(0.7),
    body: [
      [1700, 3.4, 450],
      [3100, 1.4, 700],
    ],
    breath: [0.02, 3500],
    speaks: 0.035,
    vibrato: [5.4, 13, 0.3],
  }),
  trumpet: held({
    harmonics: falling(0.85),
    body: [[1200, 1.6, 600]],
    speaks: 0.045,
    vibrato: [5.2, 11, 0.45],
  }),
  trombone: held({
    harmonics: falling(1.05),
    body: [[550, 1.6, 300]],
    speaks: 0.07,
    vibrato: [4.6, 10, 0.5],
  }),
  saxophone: held({
    harmonics: falling(0.95),
    body: [
      [620, 1.4, 260],
      [1500, 1.3, 400],
    ],
    breath: [0.05, 2800],
    speaks: 0.055,
    vibrato: [5, 18, 0.35],
  }),
  bassoon: held({
    harmonics: falling(0.8),
    body: [
      [480, 2.6, 160],
      [1200, 0.8, 300],
    ],
    breath: [0.02, 1800],
    vibrato: [4.6, 7, 0.5],
  }),
  violin: held({
    harmonics: falling(1),
    body: FIDDLE,
    breath: [0.02, 5200],
    speaks: 0.09,
    vibrato: [5.7, 20, 0.2],
  }),
  cello: held({
    harmonics: falling(1.05),
    body: [
      [220, 1.1, 80],
      [560, 1.2, 200],
      [1500, 0.7, 500],
    ],
    breath: [0.015, 3600],
    speaks: 0.1,
    vibrato: [5.1, 18, 0.25],
  }),
  harmonica: held({
    harmonics: falling(0.75),
    body: [[2100, 1.2, 700]],
    breath: [0.03, 4200],
    speaks: 0.05,
    vibrato: [5.5, 12, 0.3],
    players: [0, 5],
  }),
  accordion: held({
    harmonics: falling(0.8),
    body: [[1500, 0.8, 800]],
    speaks: 0.05,
    vibrato: [5, 0, 0],
    players: [-9, 0, 8],
  }),
  'musical saw': held({
    stops: 0.35,
    harmonics: (nth) => [1, 0.04, 0.02][nth - 1] ?? 0,
    breath: [0.015, 4800],
    speaks: 0.14,
    vibrato: [5.9, 46, 0.1],
  }),
  tuba: held({
    harmonics: falling(1.5),
    body: [[240, 1, 140]],
    speaks: 0.06,
    vibrato: [4.5, 4, 0.6],
  }),

  strings: held({
    stops: 0.5,
    harmonics: falling(1.15),
    body: FIDDLE,
    speaks: 0.32,
    vibrato: [5.3, 12, 0.1],
    players: [-11, -4, 3, 9],
  }),
  choir: held({
    stops: 0.55,
    harmonics: falling(1.1),
    body: [
      [460, 3.4, 110],
      [820, 1.6, 140],
      [2700, 0.5, 300],
    ],
    breath: [0.03, 2200],
    speaks: 0.36,
    vibrato: [4.9, 16, 0.1],
    players: [-12, -4, 5, 11],
  }),
  organ: held({
    harmonics: (nth) => [1, 0.75, 0.5, 0.32, 0, 0.16, 0, 0.12][nth - 1] ?? 0,
    speaks: 0.012,
    vibrato: [6.2, 9, 0],
  }),
  harmonium: held({
    stops: 0.25,
    harmonics: falling(0.95),
    body: [[700, 0.9, 400]],
    breath: [0.02, 1500],
    speaks: 0.16,
    vibrato: [5, 0, 0],
    players: [-4, 0, 5],
  }),
  'soft brass': held({
    stops: 0.3,
    harmonics: falling(1.35),
    body: [[480, 1.3, 260]],
    speaks: 0.16,
    vibrato: [4.7, 5, 0.5],
    players: [-6, 0, 6],
  }),
} as const satisfies Record<string, Voice>;
export type InstrumentName = keyof typeof INSTRUMENTS;
