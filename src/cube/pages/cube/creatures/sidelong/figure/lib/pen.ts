import {
  type InRoomOf,
  minus,
  plus,
  type Quad,
  times,
  type Vec3,
} from '@/cube/entities/world';
import { bar, panel } from '@/cube/features/happenings';

import { PEN_INKS } from './drawn';
import type { Fronted } from './frame';

/** A pen in the room, `nib` the thickness of its line there, held square to what it draws on. */
type Pen = InRoomOf & Fronted & { nib: number };

/** Tells whether a point of the picture is off the sheet it was drawn on. */
export type OffPaper = { isOff: (point: Vec3) => boolean };

/** What it is drawn on: `at` puts a point of the picture, right, down and towards you in its pixels, into the room. */
export type Page = Pen & OffPaper & { at: (point: Vec3) => Vec3 };

type Ink = keyof typeof PEN_INKS;

/** Each of `items` but the last, beside the one after it. */
export const paired = <T>(items: readonly T[]): Array<readonly [T, T]> =>
  items.slice(1).map((item, nth) => [items[nth] ?? item, item]);

/** How far past its ends each stretch of a line goes, in its thicknesses, so that none gapes where it turns. */
const LAPS = 0.22;

/** A pen's line through points of the room, without the ends of each stretch. */
export const penned = (
  { room, nib, facewards: front }: Pen,
  points: readonly Vec3[],
  ink: Ink = 'body',
): Quad[] =>
  paired(points).flatMap(([from, to]) => {
    const way = minus(to, from);
    const lap = times(way, (LAPS * nib) / Math.max(Math.hypot(...way), nib));
    return bar(room, [minus(from, lap), plus(to, lap)], [nib, nib], front, {
      stuff: 'plastic',
      tint: PEN_INKS[ink],
    }).slice(0, 4);
  });

/** A pen's line through points of the picture. */
export const penLine = (
  page: Page,
  points: readonly Vec3[],
  ink?: Ink,
): Quad[] =>
  penned(
    page,
    points.map((point) => page.at(point)),
    ink,
  );

/** Bare paper between four points of the picture, seen from where they go counter-clockwise: none where all of them still lie on the sheet, whose own that is. */
export const barePaper = (
  { room, at, isOff }: Page,
  corners: readonly [Vec3, Vec3, Vec3, Vec3],
): Quad[] => {
  if (!corners.some((corner) => isOff(corner))) return [];
  const [a, b, c, d] = corners;
  return [
    panel(room, [at(a), at(b), at(c), at(d)], {
      stuff: 'paper',
      tint: PEN_INKS.bare,
    }),
  ];
};

/** Bare paper seen from both its sides. */
export const leaf = (
  page: Page,
  [a, b, c, d]: readonly [Vec3, Vec3, Vec3, Vec3],
): Quad[] => [
  ...barePaper(page, [a, b, c, d]),
  ...barePaper(page, [d, c, b, a]),
];

/** Each of `items` beside the one after it, the last beside the first. */
export const ringed = <T>(items: readonly T[]): Array<readonly [T, T]> =>
  items.map((item, nth) => [item, items[(nth + 1) % items.length] ?? item]);
