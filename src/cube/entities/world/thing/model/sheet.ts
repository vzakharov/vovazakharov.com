import type { WithTall } from '@/kernel/shared/typings';

import { cross3, scaled, type Vec3 } from '@/gpu/shared/view';

import type { Sheet } from '@/cube/shared/backend-protocol';
import type { Counted } from '@/cube/shared/lib/clock';

import {
  type Facet,
  type Lying,
  plus,
  type Room,
  roomKey,
  type ThingAt,
} from '../../room';

/** A sheet of paper, in room sides of the floor it lies on: A4 on floor 1. */
export const SHEET_SIZE = { wide: 0.042, thick: 0.0004, long: 0.06 } as const;

/** The pin one is hung by: how far from its top the middle of that is, and its radius, in the sheet's widths. */
export const SHEET_TACK = { down: 0.055, radius: 0.026 } as const;

/**
 * How a piece of paper as wide as a sheet is cut: how tall it is, and the
 * radius of the round notch each corner of it has, in the same room sides.
 */
export type SheetCut = WithTall & { notch: number };

/** A whole sheet, its corners square. */
export const WHOLE_SHEET: SheetCut = { tall: SHEET_SIZE.long, notch: 0 };

/** A ticket: a sheet cut in half across, a bite out of each corner. */
export const TICKET: SheetCut = {
  tall: SHEET_SIZE.long / 2,
  notch: SHEET_SIZE.wide / 15,
};

/** A sheet of paper loose in a room, and the beat it is there in: a whole one, if not `cut`. */
export type LooseSheet = Lying &
  Counted & { as: 'haunted-sheet'; cut?: SheetCut };

/** A key naming one sheet of paper: no other is of its room and its beat. */
export const sheetKey = ({ room, beat }: Sheet): string =>
  `${room}/${String(beat)}`;

/** The `sheetKey` of a sheet as the world has it, loose. */
export const looseKey = ({ room, beat }: LooseSheet): string =>
  sheetKey({ room: roomKey(room), beat });

/** How many strips a sheet that bends is drawn in, and how many a notch is rounded by. */
const STRIPS = 10;
const ROUNDING = 8;

/** A line across a piece of paper: what share of the way up it, and how much of its width it has there. */
type Across = readonly [share: number, wide: number];

/** The lines across a piece of paper `cut` so, from its foot up, that its strips lie between. */
function linesAcross({ tall, notch }: SheetCut, isBent: boolean): Across[] {
  const [from, strips] = [notch / tall, isBent ? STRIPS : 1];
  const straight = Array.from(
    { length: strips + 1 },
    (_, i): Across => [from + (i / strips) * (1 - 2 * from), 1],
  );
  if (notch === 0) return straight;
  const foot = Array.from({ length: ROUNDING }, (_, i): Across => {
    const angle = ((i / ROUNDING) * Math.PI) / 2;
    const bitten = (2 * notch * Math.cos(angle)) / SHEET_SIZE.wide;
    return [from * Math.sin(angle), 1 - bitten];
  });
  const head = foot
    .map(([share, wide]): Across => [1 - share, wide])
    .toReversed();
  return [...foot, ...straight, ...head];
}

/**
 * The face of a sheet that is `at` some place in a frame where a room side is
 * `side` long, its length running up what is drawn on it: strip by strip from
 * its foot, its two ends turned back from the eye by `bend` radians between
 * them, forward where that is under 0. What is printed on it is `cut` with it.
 */
export function sheetFacets(
  { centred, lengthwise: up, faceward }: ThingAt,
  side: number,
  room: Room,
  bend = 0,
  cut = WHOLE_SHEET,
): Facet[] {
  const right = cross3(up, faceward);
  const long = cut.tall * side;
  const lines = linesAcross(cut, bend !== 0);
  /** The middle of the line `share` of the way up it, and the way it faces there. */
  const lineAt = (share: number): { middle: Vec3; normal: Vec3 } => {
    const angle = bend * (share - 0.5);
    const [rises, recedes] =
      bend === 0
        ? [(share - 0.5) * long, 0]
        : [
            (Math.sin(angle) / bend) * long,
            ((1 - Math.cos(angle)) / bend) * long,
          ];
    return {
      middle: plus(
        centred,
        plus(scaled(up, rises), scaled(faceward, -recedes)),
      ),
      normal: plus(
        scaled(faceward, Math.cos(angle)),
        scaled(up, Math.sin(angle)),
      ),
    };
  };
  const half = scaled(right, (SHEET_SIZE.wide / 2) * side);
  return lines.slice(1).map((to, i): Facet => {
    const [[lowAt, lowWide], [highAt, highWide]] = [lines[i] ?? to, to];
    const [low, high] = [lineAt(lowAt), lineAt(highAt)];
    const { normal } = lineAt((lowAt + highAt) / 2);
    return {
      corners: [
        plus(low.middle, scaled(half, -lowWide)),
        plus(low.middle, scaled(half, lowWide)),
        plus(high.middle, scaled(half, highWide)),
        plus(high.middle, scaled(half, -highWide)),
      ],
      normal,
      normals: [low.normal, low.normal, high.normal, high.normal],
      printed: [
        [(1 - lowWide) / 2, 1 - lowAt],
        [(1 + lowWide) / 2, 1 - lowAt],
        [(1 + highWide) / 2, 1 - highAt],
        [(1 - highWide) / 2, 1 - highAt],
      ],
      room,
    };
  });
}

const away = (way: Vec3): Vec3 => scaled(way, -1);

/**
 * What is seen of a sheet from behind the face `facets` are of. What is
 * printed on it is upright once the sheet is turned over its foot, as its face
 * is before that.
 */
export const sheetBack = (facets: readonly Facet[]): Facet[] =>
  facets.map((face) => {
    const { corners, normal, normals, printed, room } = face;
    const [a, b, c, d] = corners;
    return {
      corners: [b, a, d, c],
      normal: away(normal),
      room,
      ...(normals && {
        normals: [
          away(normals[1]),
          away(normals[0]),
          away(normals[3]),
          away(normals[2]),
        ],
      }),
      ...(printed && {
        printed: [
          [printed[1][0], 1 - printed[1][1]],
          [printed[0][0], 1 - printed[0][1]],
          [printed[3][0], 1 - printed[3][1]],
          [printed[2][0], 1 - printed[2][1]],
        ],
      }),
    };
  });
