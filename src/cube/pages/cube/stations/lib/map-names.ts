import type { Named, WithText } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import type { Costed } from '@/cube/shared/lib/cheapest-first';
import type { OfLine } from '@/cube/entities/world';

/** A rectangle of a sheet, by its sides in pixels, y down. */
type Box = readonly [left: number, top: number, right: number, bottom: number];

/** A station's mark as it is drawn: a disc, with its name beside it or without. */
export type Dot = Named & OfLine & Point & { radius: number; isNamed: boolean };

/** A straight stretch of a line, along either axis of the map. */
export type Ruled = OfLine & { between: readonly [Point, Point] };

/** What names are to be written on, and round what. */
type Around = {
  sheet: Box;
  /** Those to be named, the one that matters most first. */
  dots: readonly Dot[];
  lines: readonly Ruled[];
  /** How thick those are drawn. */
  lineThick: number;
  /** How wide a text is, in heights of its capitals. */
  measure: (text: string) => number;
};

/** A row of a name, from where its first letter stands. */
type Row = Point & WithText;

/** How high the capitals of something written are. */
type InCapitals = { capital: number };

/** A station's name where it goes. */
export type Lettered = InCapitals & OfLine & { written: readonly Row[] };

/** The heights of capitals a map's own line is lettered in: the first, unless its names fit better smaller. */
const CAPS = [23, 20, 18, 16, 14, 12] as const;
/** How high the others' are by that, and the least they are. */
const OTHERS = { share: 0.7, least: 11 } as const;
/** From one row's baseline to the next, and from a mark to its name, in capitals. */
const ROW_STEP = 1.35;
const OFF = 0.4;

/** Where a name goes by its mark, in the order that is tried: over how much of its width and its height it is to the left of and above it. */
const NAME_SIDES = [
  [0, 0],
  [0, 0.5],
  [0, 1],
  [0.5, 0],
  [0.5, 1],
  [1, 0.5],
  [1, 0],
  [1, 1],
] as const;

/** How much worse than the next side it is for a name to touch another, to lie across its own line, another one or another's mark, or so near one as to seem its name; and how much worse to have nowhere to go, and for all the names to be a size smaller. */
const ILL = {
  byName: 30,
  acrossLine: 20,
  acrossOther: 5,
  overMark: 12,
  byMark: 9,
  nowhere: 1000,
  smaller: 6,
} as const;
/** How near that is, in capitals. */
const NEAR = 0.9;

const meet = (
  [left, top, right, bottom]: Box,
  [otherLeft, otherTop, otherRight, otherBottom]: Box,
): boolean =>
  left < otherRight &&
  otherLeft < right &&
  top < otherBottom &&
  otherTop < bottom;

const aboutSpot = ({ x, y }: Point, by: number): Box => [
  x - by,
  y - by,
  x + by,
  y + by,
];

/** What a stretch takes up. */
const stretched = ({ between: [a, b] }: Ruled, thick: number): Box => [
  Math.min(a.x, b.x) - thick / 2,
  Math.min(a.y, b.y) - thick / 2,
  Math.max(a.x, b.x) + thick / 2,
  Math.max(a.y, b.y) + thick / 2,
];

/** What covers part of a sheet. */
type Covering = { covers: Box };

type Placed = Lettered & Costed & Covering;

/** Every way to write the name of `dot` beside it in capitals `capital` high, in a row or in two. */
function waysToWrite(
  { name, isOfLine, x, y, radius }: Dot,
  capital: number,
  measure: Around['measure'],
): Placed[] {
  const off = radius + OFF * capital;
  return [name.split(' '), [name]].flatMap((texts, nthForm) => {
    const wides = texts.map((text) => measure(text) * capital);
    const wide = Math.max(...wides);
    const tall = capital * (1 + ROW_STEP * (texts.length - 1));
    return NAME_SIDES.map(([over, above], nthSide): Placed => {
      const [side, rise] = [1 - 2 * over, 1 - 2 * above];
      // Beside its mark a name keeps off it along one axis, and at a corner along both, by less.
      const isCorner = side !== 0 && rise !== 0;
      const by = isCorner ? off * Math.SQRT1_2 : off;
      const left = x + side * by - over * wide;
      const top = y + rise * by - above * tall;
      return {
        isOfLine,
        capital,
        cost: nthSide + nthForm / 2,
        covers: [left, top, left + wide, top + tall],
        written: texts.map((text, nth) => ({
          text,
          x: left + over * (wide - (wides[nth] ?? 0)),
          y: top + capital * (1 + ROW_STEP * nth),
        })),
      };
    });
  });
}

/** `box` with the room about it no other name comes into. */
const roomFor = ([left, top, right, bottom]: Box, capital: number): Box => [
  left - OFF * capital,
  top - (OFF * capital) / 2,
  right + OFF * capital,
  bottom + (OFF * capital) / 2,
];

const isWithin = (
  [left, top, right, bottom]: Box,
  [sheetLeft, sheetTop, sheetRight, sheetBottom]: Box,
): boolean =>
  left >= sheetLeft &&
  top >= sheetTop &&
  right <= sheetRight &&
  bottom <= sheetBottom;

/** Names of one size with a place on a sheet. */
type Laid = InCapitals & { placed: readonly Placed[] };

/** Those of a map's own line, and how ill they fit. */
type Tried = Laid & { ill: number };

/** What another name of that line had better keep off: every line, every other mark, and the names there already. */
type Near = Laid & {
  stretches: ReadonlyArray<OfLine & Covering>;
  others: readonly Dot[];
};

/** How ill a name fits in `box`. */
function illAt(box: Box, { capital, stretches, others, placed }: Near): number {
  const byMarks = others.map((other) => {
    if (meet(aboutSpot(other, other.radius), box)) return ILL.overMark;
    const isBy = meet(aboutSpot(other, other.radius + NEAR * capital), box);
    return other.isOfLine && isBy ? ILL.byMark : 0;
  });
  const byLines = stretches
    .filter(({ covers }) => meet(covers, box))
    .map(({ isOfLine }) => (isOfLine ? ILL.acrossLine : ILL.acrossOther));
  const touching = placed.filter((other) =>
    meet(roomFor(other.covers, capital), box),
  ).length;
  return [...byMarks, ...byLines].reduce(
    (a, b) => a + b,
    touching * ILL.byName,
  );
}

/** The names a map has in capitals `capital` high: each station's of its own line in the best place left for it. */
function ownNames(
  capital: number,
  { sheet, dots, lines, lineThick, measure }: Around,
): Tried {
  const placed: Placed[] = [];
  const stretches = lines.map((stretch) => ({
    ...stretch,
    covers: stretched(stretch, lineThick),
  }));
  let ill = 0;
  for (const dot of dots.filter((one) => one.isNamed && one.isOfLine)) {
    const others = dots.filter((other) => other !== dot);
    const [best] = waysToWrite(dot, capital, measure)
      .filter(
        ({ covers }) =>
          isWithin(covers, sheet) &&
          placed.every((other) => !meet(other.covers, covers)),
      )
      .map((way) => ({
        way,
        bad: illAt(way.covers, { capital, stretches, others, placed }),
      }))
      .toSorted((a, b) => a.way.cost + a.bad - b.way.cost - b.bad);
    ill += best?.bad ?? ILL.nowhere;
    if (best !== undefined) placed.push(best.way);
  }
  return { capital, placed, ill };
}

/** Those of the other lines' stations whose names have a place clear of every line and name after `own`, and not near another's mark; in smaller letters. */
function otherNames(
  own: Laid,
  { sheet, dots, lines, lineThick, measure }: Around,
): Placed[] {
  const capital = Math.max(OTHERS.least, OTHERS.share * own.capital);
  const taken = [
    ...lines.map((stretch) => stretched(stretch, lineThick)),
    ...own.placed.map(({ covers }) => roomFor(covers, own.capital)),
  ];
  const placed: Placed[] = [];
  for (const dot of dots.filter((one) => one.isNamed && !one.isOfLine)) {
    const marks = dots
      .filter((other) => other !== dot)
      .map((other) => aboutSpot(other, other.radius + NEAR * capital));
    const way = waysToWrite(dot, capital, measure).find(
      ({ covers }) =>
        isWithin(covers, sheet) &&
        [...taken, ...marks].every((other) => !meet(other, covers)),
    );
    if (way === undefined) continue;
    taken.push(roomFor(way.covers, capital));
    placed.push(way);
  }
  return placed;
}

/** The names on a map: all those of its own line, and smaller any other there is clear room for. */
export function mapNames(around: Around): readonly Lettered[] {
  const [first, ...smaller] = CAPS;
  let best = ownNames(first, around);
  for (const [nth, capital] of smaller.entries()) {
    const ill = (nth + 1) * ILL.smaller;
    if (best.ill <= ill) break;
    const tried = ownNames(capital, around);
    if (tried.ill + ill < best.ill) best = { ...tried, ill: tried.ill + ill };
  }
  return [...otherNames(best, around), ...best.placed];
}
