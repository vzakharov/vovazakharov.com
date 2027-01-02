import type { Quad, Room, Vec3 } from '@/cube/entities/world';
import { panel } from '@/cube/features/happenings';

import type { Dot, Line } from './drawn';

/** Where a point of the drawing stands in the room: how far right and down of the sheet it is, and how far towards the fish's right side, in the sheet's units. */
export type Placing = (point: Vec3) => Vec3;

/** The fish's left side, which is the one that was drawn, or its right. */
export type Side = -1 | 1;

/** What was drawn in one pen, whose ink this is. */
export type Penned = { pen: number };

/** A face in one pen, its corners told as the drawing is. */
export type Patch = Penned & { at: readonly [Vec3, Vec3, Vec3, Vec3] };

/** `patch` seen from the `side` of the fish it is on. */
export function turnedOut({ at, pen: tint }: Patch, side: Side): Patch {
  const [a, b, c, d] = at;
  const turns = (c[0] - a[0]) * (d[1] - b[1]) - (c[1] - a[1]) * (d[0] - b[0]);
  return { at: turns * side < 0 ? [a, d, c, b] : at, pen: tint };
}

/** `patches` as they stand in the room, those that have shrunk to nothing left out. */
export const shownAs = (
  room: Room,
  patches: readonly Patch[],
  place: Placing,
): Quad[] =>
  patches
    .map(({ at: [a, b, c, d], pen: tint }) =>
      panel(room, [place(a), place(b), place(c), place(d)], {
        stuff: 'paper',
        tint,
      }),
    )
    // The way a face of no size looks is no way at all.
    .filter(({ normal: [x, y, z] }) => x * x + y * y + z * z > 0.25);

/** The four corners of every stretch of a pen's line, `half` of it on either side, each a little longer than it is so that they join. */
export const stretches = (
  line: Line,
  half: number,
): Array<readonly [Dot, Dot, Dot, Dot]> =>
  line.slice(1).flatMap((to, at) => {
    const from = line[at];
    if (from === undefined) return [];
    const [over, down] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(over, down);
    if (long < 1e-6) return [];
    const [x, y] = [(over / long) * half, (down / long) * half];
    const [a, b] = [
      [from[0] - 0.6 * x, from[1] - 0.6 * y],
      [to[0] + 0.6 * x, to[1] + 0.6 * y],
    ] as const;
    return [
      [
        [a[0] + y, a[1] - x],
        [b[0] + y, b[1] - x],
        [b[0] - y, b[1] + x],
        [a[0] - y, a[1] + x],
      ] as const,
    ];
  });

/** A single touch of a pen `half` so wide, as the line it makes. */
export const dabbed = ([right, down]: Dot, half: number): Line => [
  [right - half / 3, down],
  [right + half / 3, down],
];
