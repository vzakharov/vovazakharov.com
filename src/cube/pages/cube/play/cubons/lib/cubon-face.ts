import { memo } from '@/dice/shared/lib/memo';
import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  type Drawing,
  type Inked,
  JOTTED_ON,
  type Sheet,
  type Stroke,
} from '@/cube/shared/backend-protocol';
import {
  bounds,
  LATIN,
  measure,
  type Point,
  type Polyline,
  scrawled,
  smooth,
  strokes,
} from '@/cube/shared/lettering';
import { arrivedOn, roomKey } from '@/cube/entities/world';
import { pensOf } from '@/cube/features/cubons';

const { wide, tall } = JOTTED_ON;

const Face = roll.struct({
  hand: roll.pick(1000),
  tilt: roll.uniform(-0.035, 0.035),
  /** Which pen the first letter is in, the next one having the next. */
  first: roll.pick(7),
  /** What tells its paper from that of any sheet that blows about. */
  paper: roll.pick(2 ** 21),
});

const word = pathHash('0');
const faceOf = (cubon: string) =>
  rollWith(Face, (path) => word(`cube/cubons/${cubon}/face/${path}`));

const NAME = 'CUBON';
const TERMS = ['good for', 'one drawing'] as const;

/** How far down the sheet the name stands, the first of the terms, and a line of each pen. */
const NAME_AT = 270;
const TERMS_AT = 720;
const PENS_AT = 882;

/** Lines in the units of the sheet, y down, drawn in one ink with the hand at the height `restsAt`. */
type Inking = { ink: Inked; drawn: readonly Polyline[]; restsAt: number };

/** `lines` in em, y up, on the sheet: a capital `cap` tall, the origin at `left` and `base`. */
const onSheet = (
  lines: readonly Polyline[],
  cap: number,
  [left, base]: Point,
): Polyline[] =>
  lines.map((line) =>
    line.map(([x, y]): Point => [left + x * cap, base - y * cap]),
  );

/** Where `text` begins for its ink to be in the middle of the sheet, a capital `cap` tall. */
function leftOf(text: string, cap: number): number {
  const [left, , right] = bounds(strokes(text, LATIN));
  return wide / 2 - ((left + right) / 2) * cap;
}

const partWay = ([ax, ay]: Point, [bx, by]: Point, t: number): Point => [
  ax + (bx - ax) * t,
  ay + (by - ay) * t,
];

/** The line to cut along: the dashes of a side from `from` to `to`, a dash and the gap after it some `EVERY` long. */
const EVERY = 46;
function dashed(from: Point, to: Point): Polyline[] {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const count = Math.round(long / EVERY);
  return Array.from({ length: count }, (_, i) =>
    [0.2, 0.5, 0.8].map((at) => partWay(from, to, (i + at) / count)),
  );
}

/** How far in from the paper's edge it is to be cut. */
const EDGE = 52;
const DOODLE_CORNERS: readonly Point[] = [
  [EDGE, EDGE],
  [wide - EDGE, EDGE],
  [wide - EDGE, tall - EDGE],
  [EDGE, tall - EDGE],
];
const TO_CUT = DOODLE_CORNERS.flatMap((from, i) =>
  dashed(from, DOODLE_CORNERS[(i + 1) % DOODLE_CORNERS.length] ?? from),
);

/** How far a corner of the cube is from its middle. */
const SIDE = 128;
const DOODLE_AT: Point = [wide / 2, 490];
/** The six corners round it, seen from over one of the other two, from the top on. */
const ROUND = Array.from({ length: 6 }, (_, i): Point => {
  const turn = (i * Math.PI) / 3;
  return [
    DOODLE_AT[0] + SIDE * Math.sin(turn),
    DOODLE_AT[1] - SIDE * Math.cos(turn),
  ];
});
/** Its sides, and the edges between those one sees. */
const CUBE: readonly Polyline[] = [
  ...ROUND.map((from, i) => [from, ROUND[(i + 1) % ROUND.length] ?? from]),
  ...ROUND.filter((_, i) => i % 2 === 1).map((from) => [DOODLE_AT, from]),
];

/** A pen tried out at `x`: over, back and over again. */
const triedAt = (x: number, y: number): Polyline =>
  smooth(
    [
      [-24, -16],
      [20, -10],
      [-22, 4],
      [24, 8],
      [-10, 22],
    ].map(([dx = 0, dy = 0]): Point => [x + dx, y + dy]),
  );

/** `line` as pen strokes no two of whose points are far apart, so that a hand's shake shows in it. */
const FINE = 24;
const finely = (line: Polyline): Polyline => [
  ...line.slice(0, -1).flatMap((from, i) => {
    const to = line[i + 1] ?? from;
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(long / FINE));
    return Array.from({ length: count }, (_, k) =>
      partWay(from, to, k / count),
    );
  }),
  ...line.slice(-1),
];

/** `scrawled`'s em on the sheet, by which the hand shakes and leans. */
const EM = 95;

/**
 * Lines as hand `hand` draws them, leaning about where it rests; no other `nth`
 * lines are shaken alike.
 */
function drawnBy(
  hand: number,
  { drawn, restsAt }: Inking,
  nth: number,
): Polyline[] {
  const along = nth * 20;
  return scrawled(
    drawn.map((line) =>
      finely(line).map(([x, y]): Point => [x / EM + along, (restsAt - y) / EM]),
    ),
    hand,
  ).map((line) =>
    line.map(([x, y]): Point => [(x - along) * EM, restsAt - y * EM]),
  );
}

const faces = memo<Drawing>(32);

/**
 * What is drawn on the cubon of ID `cubon`, by hand, in the eight pens it
 * brings and no others: what it is, what it is good for, and a line of each.
 */
export const cubonFace = (cubon: string): Drawing =>
  faces(cubon, () => {
    const { hand, tilt, first } = faceOf(cubon);
    const pens = pensOf(cubon);
    const lined = pens.at(-1);
    const markers = pens.slice(0, -1);
    if (lined === undefined) throw new Error('No pen to write with');
    const pen = (nth: number): Inked =>
      markers[(first + nth) % markers.length] ?? lined;

    const cap = 122;
    const letters = Array.from(NAME, (char, i): Inking => {
      const left = leftOf(NAME, cap) + measure(NAME.slice(0, i), LATIN) * cap;
      return {
        ink: pen(i),
        drawn: onSheet(strokes(char, LATIN), cap, [left, NAME_AT]),
        restsAt: NAME_AT,
      };
    });
    const step = (wide - 2 * EDGE - 70) / pens.length;
    const inkings: Inking[] = [
      ...TO_CUT.map((dash) => ({
        ink: lined,
        drawn: [dash],
        restsAt: dash[0]?.[1] ?? 0,
      })),
      ...letters,
      ...CUBE.map((edge, i) => ({
        ink: pen(5 + (i % 3)),
        drawn: [edge],
        restsAt: DOODLE_AT[1],
      })),
      ...TERMS.map((text, row) => {
        const restsAt = TERMS_AT + row * 80;
        const left = leftOf(text, 50);
        return {
          ink: lined,
          drawn: onSheet(strokes(text, LATIN), 50, [left, restsAt]),
          restsAt,
        };
      }),
      ...pens.map((each, i) => ({
        ink: each,
        drawn: [triedAt(EDGE + 35 + step * (i + 0.5), PENS_AT)],
        restsAt: PENS_AT,
      })),
    ];
    const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
    const turned = ([x, y]: Point): number[] => {
      const [dx, dy] = [x - wide / 2, y - tall / 2];
      return [
        Math.round(wide / 2 + dx * cos - dy * sin),
        Math.round(tall / 2 + dx * sin + dy * cos),
      ];
    };
    return inkings.flatMap((inking, nth) =>
      drawnBy(hand, inking, nth).map(
        (line): Stroke => ({
          ...inking.ink,
          points: line.flatMap((point) => turned(point)),
        }),
      ),
    );
  });

const NOWHERE = roomKey(arrivedOn(1));

/** The paper the cubon of ID `cubon` is on, creased as no sheet a player finds is. */
export const cubonPaper = (cubon: string): Sheet => ({
  room: NOWHERE,
  beat: -1 - faceOf(cubon).paper,
});
