import {
  along,
  type Cut,
  dense,
  type Dot,
  GROUND,
  type Hull,
  hullOf,
  type Line,
  lineDrawn,
  type LineName,
  MARKER_HALF,
  spanAt,
} from '../../drawing';

/** Which of its legs: the one drawn in front, on its left, or the one thrown back. */
export type Leg = 'front' | 'back';
export const BOTH_LEGS = ['front', 'back'] as const satisfies readonly Leg[];

/** Which leg a thing is of. */
export type OfLeg = { ofLeg: Leg };

/** Where a shoe bends over its toe, its heel, how far it is drawn tipped over that toe, in radians, and which dot of its bow the loose end begins at. */
type Marks = Record<'ball' | 'heel' | 'tipped' | 'endsFrom', number>;

/** A shoe as it was drawn, set flat on the ground where it was not, in the sheet's units. */
export type ShoeShape = Marks & {
  hull: Hull;
  /** Where its leg comes down into it. */
  ankle: number;
  /** What is left open between its upper and its sole, that the water in it is seen through: how high, by how far right. */
  pane: ReadonlyArray<readonly [right: number, top: number, bottom: number]>;
  bow: Line;
  eyelets: readonly Line[];
};

/** What a shoe is read off: its leg's line, and from which dot of that it is the shoe, and from which the sole. */
type Read = Marks & {
  line: LineName;
  shoeFrom: number;
  soleFrom: number;
  ankle: Dot;
  bow: LineName;
  eyelets: readonly LineName[];
  /** Half how thick it is at its toe, its middle and its heel. */
  wide: readonly [number, number, number];
};

const READ: Record<Leg, Read> = {
  front: {
    line: 'front-leg',
    shoeFrom: 13,
    soleFrom: 30,
    ankle: [264, 800],
    ball: 138,
    heel: 282,
    tipped: 0,
    bow: 'front-bow',
    endsFrom: 30,
    eyelets: [
      'front-eyelet-1',
      'front-eyelet-2',
      'front-eyelet-3',
      'front-eyelet-4',
    ],
    wide: [17, 25, 15],
  },
  back: {
    line: 'back-leg',
    shoeFrom: 17,
    soleFrom: 30,
    ankle: [444, 758],
    ball: 346,
    heel: 455,
    tipped: 0.6,
    bow: 'back-bow',
    endsFrom: 26,
    eyelets: ['back-eyelet-1', 'back-eyelet-2', 'back-eyelet-3'],
    wide: [17, 24, 15],
  },
};

/** How many cuts a shoe is made of, and how many panes its water is seen through. */
const CUTS = 15;
const PANES = 11;

/** How far off the sole the highest of a pane is at the least, for there to be one. */
const PANE_LEAST = 2;

function shapeOf({
  line,
  shoeFrom: from,
  soleFrom: sole,
  ankle,
  ball,
  heel,
  tipped,
  bow,
  endsFrom,
  eyelets,
  wide,
}: Read): ShoeShape {
  const [cos, sin] = [Math.cos(tipped), Math.sin(tipped)];
  const flat = ([right, down]: Dot): Dot => {
    const [over, under] = [right - ball, down - GROUND];
    return [ball + over * cos - under * sin, GROUND + over * sin + under * cos];
  };
  const outline = dense(
    lineDrawn(line, 0, [from, Infinity]).map((dot) => flat(dot)),
    1.5,
  );
  const upper = lineDrawn(line, 0, [from, sole]).map((dot) => flat(dot));
  const under = lineDrawn(line, 0, [sole, Infinity]).map((dot) => flat(dot));
  const rights = outline.map(([right]) => right);
  const ends = [
    Math.min(...rights) - MARKER_HALF,
    Math.max(...rights) + MARKER_HALF,
  ] as const;
  const long = ends[1] - ends[0];
  const [lowest] = [Math.max(...under.map(([, down]) => down)) + MARKER_HALF];
  const cuts = Array.from({ length: CUTS }, (_, at): Cut => {
    // Closer together at the toe and the heel, where it is round.
    const share = (1 - Math.cos((Math.PI * (at + 0.12)) / (CUTS - 0.76))) / 2;
    const right = ends[0] + long * Math.min(0.998, share);
    const [top, bottom] = spanAt(outline, right);
    const round = Math.min(
      1,
      (2 * Math.sqrt(share * (1 - share))) ** 0.7 * 1.25,
    );
    const thick = along(
      [
        [0, wide[0]],
        [0.3, wide[1]],
        [1, wide[2]],
      ],
      share,
    );
    return {
      right,
      middle: (top + bottom) / 2 + GROUND - lowest,
      high: (bottom - top) / 2,
      wide: Math.max(2, thick * round),
    };
  });
  const lifted = GROUND - lowest;
  const settled = (dots: Line): Line =>
    dots.map((dot): Dot => {
      const [right, down] = flat(dot);
      return [right, down + lifted];
    });
  const inside = (right: number): readonly [number, number, number] => [
    right,
    along(upper.toReversed().toSorted(byRight), right) + MARKER_HALF + lifted,
    along(under.toSorted(byRight), right) - MARKER_HALF + lifted,
  ];
  const open = Array.from({ length: 60 }, (_, at) =>
    inside(ends[0] + 15 + ((long - 30) * at) / 59),
  ).filter(([, top, bottom]) => bottom - top > PANE_LEAST);
  const [first, last] = [open[0], open.at(-1)];
  if (first === undefined || last === undefined) throw new Error('No pane');
  return {
    hull: hullOf(cuts, 12),
    ankle: flat(ankle)[0],
    ball,
    heel: flat([heel, GROUND - 60])[0],
    tipped,
    pane: Array.from({ length: PANES }, (_, at) =>
      inside(first[0] + ((last[0] - first[0]) * at) / (PANES - 1)),
    ),
    bow: settled(lineDrawn(bow, 0)),
    endsFrom,
    eyelets: eyelets.map((name) => settled(lineDrawn(name, 0))),
  };
}

function byRight(a: Dot, b: Dot): number {
  return a[0] - b[0];
}

export const SHOES: Record<Leg, ShoeShape> = {
  front: shapeOf(READ.front),
  back: shapeOf(READ.back),
};
