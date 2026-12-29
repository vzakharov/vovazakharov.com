import type { Drawing, PenKind, Stroke } from '@/cube/shared/backend-protocol';

/** A stroke of a pen of `kind` through the points `at` gives of 0 to 1, `count` of them. */
const scrawl = (
  kind: PenKind,
  ink: number,
  count: number,
  at: (share: number) => readonly [number, number],
): Stroke => ({
  kind,
  ink,
  points: Array.from({ length: count }, (_, i) => at(i / (count - 1)))
    .flat()
    .map((unit) => Math.round(unit)),
});

const line = (
  kind: PenKind,
  ink: number,
  [x, y]: readonly [number, number],
  [toX, toY]: readonly [number, number],
): Stroke =>
  scrawl(kind, ink, 8, (share) => [
    x + (toX - x) * share + 5 * Math.sin(share * 9),
    y + (toY - y) * share + 5 * Math.cos(share * 7),
  ]);

/** A loop round `[x, y]`, a little past where it began. */
const loop = (
  kind: PenKind,
  ink: number,
  [x, y]: readonly [number, number],
  [wide, tall]: readonly [number, number],
): Stroke =>
  scrawl(kind, ink, 26, (share) => {
    const turn = share * 6.7 - 1.4;
    return [x + wide * Math.cos(turn), y + tall * Math.sin(turn)];
  });

const [BLUE, RED, GREY] = [0x1f_29_6f, 0xb0_1c_2e, 0x3a_3a_3e];

/** What a script draws on a sheet it hangs: a long-legged something with a grin, in every kind of pen. */
export const SCRIBBLE: Drawing = [
  loop('ballpoint', BLUE, [350, 340], [150, 120]),
  loop('ballpoint', BLUE, [295, 310], [26, 30]),
  loop('ballpoint', BLUE, [410, 305], [34, 38]),
  { kind: 'marker', ink: RED, points: [300, 316] },
  { kind: 'marker', ink: RED, points: [402, 312] },
  scrawl('marker', RED, 18, (share) => [
    260 + 185 * share,
    395 + 34 * Math.sin(share * Math.PI),
  ]),
  loop('pencil', GREY, [350, 570], [90, 130]),
  line('ballpoint', BLUE, [265, 530], [110, 640]),
  line('ballpoint', BLUE, [110, 640], [70, 560]),
  line('ballpoint', BLUE, [435, 530], [600, 470]),
  line('ballpoint', BLUE, [600, 470], [640, 390]),
  line('crayon', RED, [310, 690], [230, 900]),
  line('crayon', RED, [390, 690], [470, 905]),
  scrawl('pencil', GREY, 30, (share) => [
    240 + 220 * share,
    165 + 40 * Math.abs(Math.sin(share * 16)),
  ]),
];
