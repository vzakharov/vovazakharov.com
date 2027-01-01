import {
  along,
  type Cut,
  dense,
  type Dot,
  hullOf,
  lineDrawn,
  spanAt,
} from '../../drawing';

/** How thick half the fish is, by how far right of the sheet: the one thing of its body that is not on the paper. */
const THICK: readonly Dot[] = [
  [41, 5],
  [46, 22],
  [56, 36],
  [75, 48],
  [110, 57],
  [165, 60],
  [225, 55],
  [290, 40],
  [350, 23],
  [395, 11],
  [411, 9],
  [440, 9],
  [520, 7],
  [605, 3],
];

/** Where the rings of its body are: close where its outline turns, at the nose and round the tail. */
const RINGS_AT = [
  41.4, 43, 47, 54, 64, 80, 105, 135, 170, 205, 240, 275, 312, 350, 385, 408,
  425, 450, 480, 510, 531, 540, 546, 550, 555, 562, 571, 582, 595, 605.4,
];

const OUTLINE = dense(lineDrawn('outline', 0), 1.5);

/** Its body from nose to tail, as one skin: fat to the waist its outline crosses at, and flat past it. */
export const FLANK = hullOf(
  RINGS_AT.map((right): Cut => {
    const [top, bottom] = spanAt(OUTLINE, right);
    return {
      right,
      middle: (top + bottom) / 2,
      high: (bottom - top) / 2,
      wide: along(THICK, right),
    };
  }),
  14,
);

/** How high its back is, so far right of the sheet. */
export function backAt(right: number): number {
  const { middle, high } = FLANK.cutAt(right);
  return middle - high * 0.97;
}
