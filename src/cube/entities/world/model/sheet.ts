import { cross3, scaled, type Vec3 } from '@/gpu/shared/view';

import type { Sheet } from '@/cube/shared/backend-protocol';
import type { Counted } from '@/cube/shared/lib/clock';

import type { Lying, ThingAt } from './pose';
import { type Facet, plus } from './quad';
import { type Room, roomKey } from './room';

/** A sheet of paper, in room sides of the floor it lies on: A4 on floor 1. */
export const SHEET_SIZE = { wide: 0.042, thick: 0.0004, long: 0.06 } as const;

/** The pin one is hung by: how far from its top the middle of that is, and its radius, in the sheet's widths. */
export const SHEET_TACK = { down: 0.055, radius: 0.026 } as const;

/** A sheet of paper loose in a room, and the beat it is there in. */
export type LooseSheet = Lying & Counted & { as: 'haunted-sheet' };

/** A key naming one sheet of paper: no other is of its room and its beat. */
export const sheetKey = ({ room, beat }: Sheet): string =>
  `${room}/${String(beat)}`;

/** The `sheetKey` of a sheet as the world has it, loose. */
export const looseKey = ({ room, beat }: LooseSheet): string =>
  sheetKey({ room: roomKey(room), beat });

/** How many strips a sheet that bends is drawn in. */
const STRIPS = 10;

/**
 * The face of a sheet that is `at` some place in a frame where a room side is
 * `side` long, its length running up what is drawn on it: strip by strip from
 * its foot, its two ends turned back from the eye by `bend` radians between
 * them, forward where that is under 0.
 */
export function sheetFacets(
  { centred, lengthwise: up, faceward }: ThingAt,
  side: number,
  room: Room,
  bend = 0,
): Facet[] {
  const right = cross3(up, faceward);
  const long = SHEET_SIZE.long * side;
  const strips = bend === 0 ? 1 : STRIPS;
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
  return Array.from({ length: strips }, (_, strip): Facet => {
    const [from, to] = [strip / strips, (strip + 1) / strips];
    const [low, high] = [lineAt(from), lineAt(to)];
    const { normal } = lineAt((from + to) / 2);
    return {
      corners: [
        plus(low.middle, scaled(half, -1)),
        plus(low.middle, half),
        plus(high.middle, half),
        plus(high.middle, scaled(half, -1)),
      ],
      normal,
      normals: [low.normal, low.normal, high.normal, high.normal],
      printed: [
        [0, 1 - from],
        [1, 1 - from],
        [1, 1 - to],
        [0, 1 - to],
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
