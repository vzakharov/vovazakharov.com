import type { Ranged, WithTall } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import { unit, type Vec3 } from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import { bends } from '@/cube/features/paper';

import { type Joint, lineOf, type PenNib, type Strip } from './line';
import { lensesAt, onBeard, overNose, type Relief } from './relief';

/** The soles of its feet on the sheet, and the line down the middle of it, in the sheet's units. */
const SOLES_AT = 706;
const MIDLINE = 352;

/** A spot of the sheet in the figure's own frame: so far `out` to whoever it faces, up from its soles, and to its own right. */
export const offPaper = ({ x, y }: Point, out: number): Vec3 => [
  out,
  SOLES_AT - y,
  MIDLINE - x,
];

export const BROWN_PEN: PenNib = {
  wide: 9.6,
  bulges: 5,
  onTop: 0xac_62_34,
  shaded: 0x86_45_1c,
};
const INK: PenNib = {
  wide: 4,
  bulges: 3.6,
  onTop: 0x2e_10_2c,
  shaded: 0x24_0b_22,
};
const HAIR: PenNib = { ...INK, wide: 4.4 };
const VIOLET: PenNib = {
  wide: 9.6,
  bulges: 5,
  onTop: 0x66_31_ac,
  shaded: 0x50_20_90,
};
/** Lipstick: pink, but red wherever it lies over the brown. */
const RED: PenNib = {
  wide: 9,
  bulges: 4,
  onTop: 0xb2_3c_2a,
  shaded: 0x92_2a_22,
};
const PINK = 0xe6_45_9a;

/** How far over the beard the lips are, and the line between them. */
const LIPSTICK = 24;
export const BETWEEN_LIPS = LIPSTICK + 6;

/** How much nearer whoever looks each unit of a line lies than the one before. */
const RISES = 0.004;

/** How far, in the sheet's units, a line may cut its bends short. */
const CUTS = { marker: 2.6, ballpoint: 1.6 };

/** The hairs by where they stand, from its right ear over the crown to its left, each so far behind its face. */
export const BENT_HAIRS = {
  'hair-1': -62,
  'hair-2': -96,
  'hair-3': -40,
  'hair-4': -110,
  'hair-5': -58,
  'hair-6': -92,
  'hair-7': -34,
  'hair-8': -104,
  'hair-9': -56,
  'hair-10': -74,
} as const;
/** The one that was never bent. */
export const STRAIGHT_HAIR = 'straight-hair';
const STRAIGHT_BEHIND = -48;

/** Which points of the one line both lips are make each of them. */
const LIPS = { upper: [0, 18], lower: [18, Infinity] } as const;

/** Where the lipstick missed the beard, by lip. */
const MISSED: Record<keyof typeof LIPS, ReadonlyArray<readonly Point[]>> = {
  upper: [
    [
      { x: 284, y: 563 },
      { x: 312, y: 563 },
      { x: 343, y: 558 },
      { x: 264, y: 551 },
    ],
  ],
  lower: [
    [
      { x: 366, y: 578 },
      { x: 391, y: 576 },
      { x: 400, y: 567 },
      { x: 400, y: 567 },
    ],
    [
      { x: 431, y: 573 },
      { x: 434, y: 566 },
      { x: 425, y: 568 },
      { x: 425, y: 568 },
    ],
  ],
};

/** The way out of a relief where it is flat, or wherever it slopes. */
function squareTo(relief: Relief, { x, y }: Point): Vec3 {
  const by = 3;
  const slope = (dx: number, dy: number): number =>
    (relief({ x: x + dx, y: y + dy }) - relief({ x: x - dx, y: y - dy })) /
    (2 * by);
  // Right is against x, and up against y.
  return unit([1, slope(0, by), slope(by, 0)]);
}

type Marked = { spots: readonly Point[]; relief: Relief; nib: PenNib };

/** A line of the sheet lying on `relief`, each later stretch of it over the ones before. */
function marked({ spots, relief, nib }: Marked): Strip[] {
  const cut = nib === INK || nib === HAIR ? CUTS.ballpoint : CUTS.marker;
  const shape = [
    ...spots.slice(0, 1),
    ...bends(spots, cut),
    ...spots.slice(-1),
  ];
  let gone = 0;
  const places = shape.map((point, nth) => {
    const before = shape[nth - 1] ?? point;
    gone += Math.hypot(point.x - before.x, point.y - before.y);
    return { point, gone };
  });
  const joints: Joint[] = places.map(({ point, gone: until }) => ({
    at: offPaper(point, relief(point) + until * RISES),
    lifts: squareTo(relief, point),
    along: until / Math.max(gone, 1),
  }));
  return lineOf(joints, nib);
}

const pinkOn = (lip: keyof typeof LIPS): Strip[] =>
  MISSED[lip].map((corners) => {
    const [a, b, c, d] = corners.map((point) =>
      offPaper(point, onBeard(LIPSTICK + 5.5)(point)),
    );
    if (!a || !b || !c || !d) throw new Error('A patch of fewer corners');
    return { corners: [a, b, c, d], along: [0.5, 0.5, 0.5, 0.5], ink: PINK };
  });

/** How high and how wide some of it is where it was drawn. */
export type Extent = { up: Ranged; right: Ranged };

/** One hair where it was drawn: the spot it stands on, and how high it is over that. */
type Rooted = Extent & WithTall & { grows: Vec3 };

/** Nothing but so far `out`, wherever one is. */
const level =
  (out: number): Relief =>
  () =>
    out;

/** What the figure is made of, each part by itself, in the sheet's units. */
export type Parts = {
  strips: ReadonlyMap<string, readonly Strip[]>;
  hairs: ReadonlyMap<string, Rooted>;
  /** All of it but its hairs and its legs. */
  mask: Extent;
  /** The line its mouth opens along, from its right to its left, and its legs down from the hip. */
  smirk: readonly Point[];
  legs: readonly [readonly Point[], readonly Point[]];
};

const known = new WeakMap<Creature['lines'], Parts>();

/** The parts of the figure whose `lines` those are. */
export function partsOf(lines: Creature['lines']): Parts {
  const made = known.get(lines) ?? madeOf(lines);
  known.set(lines, made);
  return made;
}

export const isHair = (name: string): boolean => name.includes('hair');

const along = (corners: readonly Vec3[], axis: 0 | 1 | 2): Ranged => {
  const all = corners.map((corner) => corner[axis]);
  return { from: Math.min(...all), to: Math.max(...all) };
};

const extentOf = (corners: readonly Vec3[]): Extent => ({
  up: along(corners, 1),
  right: along(corners, 2),
});

function rooted(strips: readonly Strip[]): Rooted {
  const corners = strips.flatMap(({ corners: own }) => own);
  const extent = extentOf(corners);
  const { from: low, to: top } = extent.up;
  const lowest = corners.find(([, up]) => up === low);
  return {
    ...extent,
    grows: [along(corners, 0).from, low, lowest?.[2] ?? extent.right.from],
    tall: top - low,
  };
}

function madeOf(lines: Creature['lines']): Parts {
  const pointsOf = (name: string): Point[] => {
    const line = lines[name];
    if (line === undefined) throw new Error(`No line drawn: ${name}`);
    const { points } = line;
    return points.flatMap((x, nth) => {
      const y = points[nth + 1];
      return nth % 2 === 0 && y !== undefined ? [{ x, y }] : [];
    });
  };
  const drawn = (
    name: string,
    relief: Relief,
    nib: PenNib,
  ): [string, Strip[]] => [
    name,
    marked({ spots: pointsOf(name), relief, nib }),
  ];
  const lip = (which: keyof typeof LIPS): [string, Strip[]] => {
    const points = pointsOf('lips').slice(...LIPS[which]);
    const relief = onBeard(LIPSTICK);
    return [
      `${which}-lip`,
      [...marked({ spots: points, relief, nib: RED }), ...pinkOn(which)],
    ];
  };
  const strips = new Map([
    drawn('bowl', onBeard(0), BROWN_PEN),
    drawn('beard', onBeard(4), BROWN_PEN),
    drawn('moustache', overNose(20), BROWN_PEN),
    drawn('nose', overNose(20), BROWN_PEN),
    drawn('left-frame-side', lensesAt(4), INK),
    drawn('left-frame', lensesAt(4), INK),
    drawn('right-frame', lensesAt(4), INK),
    drawn('bridge', lensesAt(4), INK),
    drawn('left-eye', lensesAt(-3), VIOLET),
    drawn('right-eye', lensesAt(-3), VIOLET),
    lip('upper'),
    lip('lower'),
    drawn('smirk', onBeard(BETWEEN_LIPS), INK),
    ...Object.entries(BENT_HAIRS).map(([name, behind]) =>
      drawn(name, level(behind), HAIR),
    ),
    drawn(STRAIGHT_HAIR, level(STRAIGHT_BEHIND), HAIR),
  ]);
  return {
    strips,
    hairs: new Map(
      [...strips].flatMap(([name, own]) =>
        isHair(name) ? [[name, rooted(own)] as const] : [],
      ),
    ),
    mask: extentOf(
      [...strips].flatMap(([name, own]) =>
        isHair(name) ? [] : own.flatMap(({ corners }) => corners),
      ),
    ),
    smirk: pointsOf('smirk'),
    legs: [pointsOf('left-leg'), pointsOf('right-leg')],
  };
}
