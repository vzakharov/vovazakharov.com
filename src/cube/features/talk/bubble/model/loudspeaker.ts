import type { Quad } from '@/cube/entities/world';

import {
  type Board,
  BUBBLE_OUTLINE,
  type Corners,
  figureOf,
  type Loose,
  LOUDSPEAKER,
} from '../../drawing';
import type { Spot } from '../../line';
import {
  CARD_CLEAR,
  CARD_THICK,
  cardOf,
  type Drawn,
  facedOf,
  fromBehind,
  inkedOn,
} from './card';
import { type Sheet, sheetOf, spotOn } from './sheet';

/** How far before the board's middle the disc's is, in heads: what is written on the board passes under it. */
const BEFORE = 0.012;

/** How many sides the disc has: nobody counts them from afar. */
const DISC_SIDES = { near: 20, afar: 8 } as const;

/** The disc of a loudspeaker, cut with so many `sides`. */
function discOf(sides: number): Board {
  const at = (nth: number): Spot => {
    const angle = (2 * Math.PI * nth) / sides - Math.PI / 2;
    return [LOUDSPEAKER * Math.cos(angle), LOUDSPEAKER * Math.sin(angle)];
  };
  return {
    edge: Array.from({ length: sides }, (_, nth) => at(nth)),
    faces: Array.from({ length: sides / 2 }, (_, nth) => [
      at(-nth - 1),
      at(nth + 1),
      at(nth),
      at(-nth),
    ]),
  };
}

/** The line through `points`, so `thick`. */
const thickly = (points: readonly Spot[], thick: number): Corners[] => {
  const sides = points.map(([x, y], i): readonly [Spot, Spot] => {
    const [ax, ay] = points[i - 1] ?? [x, y];
    const [bx, by] = points[i + 1] ?? [x, y];
    const long = Math.hypot(bx - ax, by - ay);
    const [dx, dy] = [
      (-(by - ay) / long) * (thick / 2),
      ((bx - ax) / long) * (thick / 2),
    ];
    return [
      [x + dx, y + dy],
      [x - dx, y - dy],
    ];
  });
  return sides.slice(1).flatMap(([low, high], i): Corners[] => {
    const before = sides[i];
    return before === undefined ? [] : [[before[0], low, high, before[1]]];
  });
};

/** The parcel tape that holds the disc on from behind: how far from its middle the strips cross, their half size, and the way each runs. */
const TAPE = {
  paint: 0xe2_be_80,
  crossing: [0.2, 0.13],
  half: [0.32, 0.075],
  turns: [0.85, 0.15],
} as const;

/** How many teeth the ends of the tape were torn with, and how deep they are, in heads. */
const TEETH = 3;
const TOOTH = 0.035;

/** One strip of the tape, as it holds a disc on the page's left, about where the strips cross. */
function stripAt(turn: number): Corners[] {
  const [long, wide] = TAPE.half;
  const put = ([x, y]: Spot): Spot => [
    x * Math.cos(turn) - y * Math.sin(turn),
    x * Math.sin(turn) + y * Math.cos(turn),
  ];
  const teeth = [-1, 1].flatMap((end) =>
    Array.from({ length: TEETH }, (_, nth): Corners => {
      const from = wide * ((2 * nth) / TEETH - 1);
      const to = from + (2 * wide) / TEETH;
      const tip = put([end * (long + TOOTH), (from + to) / 2]);
      return end > 0
        ? [put([long, to]), tip, tip, put([long, from])]
        : [tip, put([-long, to]), put([-long, from]), tip];
    }),
  );
  return [
    [
      put([-long, wide]),
      put([long, wide]),
      put([long, -wide]),
      put([-long, -wide]),
    ],
    ...teeth,
  ];
}

/** The tape on the back of `sheet`, whose loudspeaker hangs at `middle` of its page. */
function tapeOn(sheet: Sheet, [x, y]: Spot): Quad[] {
  // Held on the page's right, it is the same tape in a mirror.
  const side = x > 0 ? -1 : 1;
  const [across, down] = TAPE.crossing;
  const put = ([dx, dy]: Spot): Spot => [
    x + side * (across + dx),
    y + down + dy,
  ];
  return TAPE.turns.flatMap((turn, nth) =>
    stripAt(turn).map(([a, b, c, d]) => {
      const corners: Corners = [put(a), put(b), put(c), put(d)];
      const forth = -CARD_THICK / 2 - CARD_CLEAR * (nth + 1);
      return fromBehind(
        facedOf(
          sheet,
          side > 0 ? corners : [corners[3], corners[2], corners[1], corners[0]],
          forth,
          TAPE.paint,
        ),
        TAPE.paint,
      );
    }),
  );
}

type Hanging = Record<'isOn' | 'isAfar' | 'isBoard', boolean>;

/**
 * The loudspeaker at `place` of the page on `sheet`, `isOn` or crossed out, with
 * the tape that holds it where there `isBoard` to be taped to, but not `isAfar`.
 */
export function loudspeakerIn(
  sheet: Sheet,
  place: Loose,
  { isOn, isAfar, isBoard }: Hanging,
): Drawn {
  const own = sheetOf(sheet, place);
  const disc: Sheet = { ...own, pinnedAt: spotOn(own, [0, 0], BEFORE) };
  const board = discOf(isAfar ? DISC_SIDES.afar : DISC_SIDES.near);
  const [first = [0, 0]] = board.edge;
  const { body, lines, linesThick, paints } = figureOf(isOn);
  const drawnOn = CARD_THICK / 2 + CARD_CLEAR;
  const rim = {
    points: [...board.edge, first],
    strokeWide: 0.9 * BUBBLE_OUTLINE,
    hides: 1,
  };
  return {
    quads: [
      ...cardOf(disc, board, true, paints.disc).quads,
      ...body.map((face) => facedOf(disc, face, drawnOn, paints.body)),
      ...lines.flatMap((line, nth) =>
        thickly(line, linesThick).map((face) =>
          facedOf(disc, face, drawnOn + CARD_CLEAR * nth, paints.lines),
        ),
      ),
      ...(isBoard && !isAfar ? tapeOn(sheet, place.middle) : []),
    ],
    ink: [inkedOn(disc, rim, { isOneSided: true })],
  };
}
