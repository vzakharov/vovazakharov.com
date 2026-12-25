import type { Rolls } from '@/arcade/shared/rolls';

import type { Paints } from '../config/paints';

/** The box a side of a cabinet is printed on, in its units. */
export const SIDE = { wide: 96, tall: 150 } as const;

const { wide: WIDE, tall: TALL } = SIDE;

type Point = readonly [number, number];

const n = (value: number): string => String(Math.round(value * 10) / 10);

const shape = (points: readonly Point[], paint: string): string =>
  `<path fill="${paint}" d="M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z"/>`;

const disc = (x: number, y: number, r: number, paint: string): string =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${paint}"/>`;

/** A star of `points` rays about a point, every other corner at `waist` of its reach. */
function star(
  [x, y]: Point,
  reach: number,
  [points, waist]: readonly [number, number],
  paint: string,
): string {
  const corners = Array.from({ length: points * 2 }, (_, nth): Point => {
    const far = nth % 2 === 0 ? reach : reach * waist;
    const turn = (nth / points) * Math.PI;
    return [x + Math.sin(turn) * far, y - Math.cos(turn) * far];
  });
  return shape(corners, paint);
}

/** What a side is printed with, from the ground up. */
type Print = (rolls: Rolls, paints: Paints) => string;

/** Bands that run up the side, and bend. */
const bands: Print = (rolls, [a, b, c, d]) => {
  const [from, bend] = [
    rolls.whole('from', 60, 110),
    rolls.whole('bend', 24, 70),
  ];
  const broad = rolls.whole('broad', 8, 13);
  const slope = rolls.whole('slope', 18, 60);
  return [a, b, c, d]
    .map((paint, nth) => {
      const at = nth * broad;
      return shape(
        [
          [0, from + at],
          [bend + at * 0.4, from + at],
          [WIDE, from + at - slope],
          [WIDE, from + at - slope + broad - 1.4],
          [bend + at * 0.4 + 2, from + at + broad - 1.4],
          [0, from + at + broad - 1.4],
        ],
        paint,
      );
    })
    .join('');
};

/** Rays out of one point. */
const burst: Print = (rolls, [a, b, c, d]) => {
  const at: Point = [rolls.whole('x', 10, 80), rolls.whole('y', 50, 120)];
  const count = rolls.whole('rays', 9, 16);
  const rays = Array.from({ length: count }, (_, nth) => {
    const [from, to] = [nth, nth + 0.5].map((turn): Point => {
      const angle = (turn / count) * Math.PI * 2;
      return [at[0] + Math.cos(angle) * 220, at[1] + Math.sin(angle) * 220];
    });
    return from && to ? shape([at, from, to], nth % 2 === 0 ? c : d) : '';
  });
  const spikes = [rolls.whole('spikes', 5, 12), 0.45] as const;
  return [...rays, star(at, 30, spikes, b), star(at, 21, spikes, a)].join('');
};

/** A sun with slats over a ridge of hills. */
const sunset: Print = (rolls, [a, b, c, d, ground]) => {
  const [x, y] = [rolls.whole('x', 30, 66), rolls.whole('y', 56, 84)];
  const r = rolls.whole('r', 24, 38);
  const slats = Array.from({ length: 5 }, (_, nth) => {
    const top = y + nth * (r / 5);
    const deep = 1 + nth * 0.9;
    return `<rect x="0" y="${n(top)}" width="${String(WIDE)}" height="${n(deep)}" fill="${ground}"/>`;
  });
  const ridge = Array.from(
    { length: 9 },
    (_, nth): Point => [
      nth * 12,
      y + r * 0.62 + rolls.share(`hill/${String(nth)}`) * 26 - (nth % 2) * 12,
    ],
  );
  const lines = Array.from({ length: 6 }, (_, nth) => {
    const at = y + r + 16 + nth * nth * 1.7;
    return `<rect x="0" y="${n(at)}" width="${String(WIDE)}" height="1" fill="${b}"/>`;
  });
  return [
    disc(x, y, r, b),
    disc(x, y - 1, r - 5, a),
    ...slats,
    shape([[0, TALL], ...ridge, [WIDE, TALL]], d),
    ...lines,
    shape(
      [
        ...ridge.map(([hx, hy], nth): Point => [hx, hy + (nth % 2) * 3]),
        [WIDE, y + r + 12],
        [0, y + r + 12],
      ],
      c,
    ),
  ].join('');
};

/** Rings about a point, and something flying out of them. */
const rings: Print = (rolls, [a, b, c, d, ground]) => {
  const at: Point = [rolls.whole('x', 0, WIDE), rolls.whole('y', 40, 110)];
  const each = rolls.whole('each', 9, 14);
  const paints = [d, ground, c, ground, b, ground, a];
  return paints
    .map((paint, nth) =>
      disc(at[0], at[1], (paints.length - nth) * each, paint),
    )
    .join('');
};

/** One bolt of lightning, `shift` from the left at its foot. */
function bolt(shift: number, broad: number, paint: string): string {
  const steps = 5;
  const edge = Array.from({ length: steps * 2 }, (_, nth): Point => {
    const row = Math.ceil(nth / 2) / steps;
    const kick = nth % 2 === 0 ? 0 : 17;
    return [shift + 74 - row * 62 + kick, row * TALL];
  });
  const back = edge.toReversed().map(([x, y]): Point => [x - broad, y + 4]);
  return shape([...edge, ...back], paint);
}

/** Lightning from the marquee to the floor. */
const bolts: Print = (rolls, [a, b, c, d]) => {
  const lean = rolls.whole('lean', -14, 16);
  return [
    bolt(lean + 18, 34, d),
    bolt(lean + 10, 25, c),
    bolt(lean + 4, 16, b),
    bolt(lean, 7, a),
  ].join('');
};

/** Chevrons, one inside another. */
const chevrons: Print = (rolls, [a, b, c, d]) => {
  const tip = rolls.whole('tip', 52, 86);
  const each = rolls.whole('each', 11, 17);
  const way = rolls.happens('down', 0.5) ? 1 : -1;
  return [d, c, b, a, b, c, d]
    .map((paint, nth) => {
      const y = tip + (nth - 3) * each * 1.35;
      const drop = way * 26;
      return shape(
        [
          [0, y],
          [WIDE / 2, y + drop],
          [WIDE, y],
          [WIDE, y + each],
          [WIDE / 2, y + drop + each],
          [0, y + each],
        ],
        paint,
      );
    })
    .join('');
};

const PRINTED: readonly Print[] = [
  bands,
  burst,
  sunset,
  rings,
  bolts,
  chevrons,
];

/** A few stars where nothing says otherwise. */
const sky = (rolls: Rolls, a: string, ground: string): string =>
  `<rect width="${String(WIDE)}" height="${String(TALL)}" fill="${ground}"/>${Array.from(
    { length: 16 },
    (_, nth) => {
      const own = rolls.under(`star/${String(nth)}`);
      const at: Point = [own.share('x') * WIDE, own.share('y') * TALL];
      return star(at, 0.8 + own.share('r') * 2.2, [4, 0.22], a);
    },
  ).join('')}`;

/** What both sides of a cabinet are printed with, as the address of a picture. */
export function sideArt(rolls: Rolls, paints: Paints): string {
  const print = rolls.among('print', PRINTED);
  const [bright] = paints;
  const drawn = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(WIDE)} ${String(TALL)}" preserveAspectRatio="none">${sky(rolls, bright, paints[4])}${print(rolls, paints)}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(drawn)}")`;
}
