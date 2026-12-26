import type { Wide } from '@/scene/shared/lib/plane';

import type { Tools, Vary } from '../../tools';

/** How thick a cabinet's side is. */
const SIDE = 0.022;

/** How far the glass, and how far the marquee, keeps off the ends of what it is set in. */
export const INSET = { glass: 0.025, marquee: 0.01 };

/** A point of a cabinet's outline from the side: out from its back, and up. */
export type Point = readonly [z: number, y: number];

/** A cabinet as it is seen from the side, and how wide it is. */
export type Outline = Wide & {
  /**
   * Its front from the foot up: foot, chin, the panel's lip, the glass's sill,
   * its brow, the marquee's foot and its crown.
   */
  front: readonly [Point, Point, Point, Point, Point, Point, Point];
  /** How far it leans sideways, per metre up. */
  rake: number;
};

/** What an outline is drawn to: where it starts, how high its lower part goes, and how big it is. */
type Frame = Wide & { base: number; chin: number; stoutness: number };

const upFrom = ([z, y]: Point, angle: number, length: number): Point => [
  z + Math.sin(angle) * length,
  y + Math.cos(angle) * length,
];

/** How wide what lies between the sides of a cabinet `wide` across is. */
export const innerWide = (wide: number): number => wide - 2 * SIDE;

/** The glass's width between sides `inner` apart. */
export const glassWide = (inner: number): number => inner - 2 * INSET.glass;

/** The marquee's width between sides `inner` apart. */
export const marqueeWide = (inner: number): number => inner - 0.02;

/**
 * The outline rolled by `vary` within `frame`: near every cabinet ever built
 * at the top of the cube, and farther from any the deeper its room.
 */
export function outlineOf(
  { depth: warped }: Tools,
  vary: Vary,
  { base, chin, stoutness: deep, across }: Frame,
): Outline {
  const small = Math.min(1, across / 0.66);
  const warp = (k: number): number => (vary(k) - 0.5) * 2 * warped;
  const inner = innerWide(across);
  const foot: Point = [deep * (0.84 + 0.12 * vary(4)), base];
  const lip: Point = [
    deep + small * (0.05 + 0.07 * vary(5)),
    chin + 0.1 * small,
  ];
  const sill: Point = [
    lip[0] - small * (0.25 + 0.05 * vary(6)),
    lip[1] + small * (0.05 + 0.04 * vary(7)),
  ];
  const brow = upFrom(
    sill,
    -(0.1 + 0.18 * vary(8)),
    (glassWide(inner) * 3) / 4 + 2 * INSET.glass,
  );
  const visor: Point = [
    Math.max(0.2, brow[0] + small * (0.1 + 0.16 * vary(11)) + 0.2 * warp(12)),
    brow[1] + small * (0.05 + 0.05 * vary(13)),
  ];
  const crown = upFrom(
    visor,
    (vary(14) - 0.5) * 0.5 + 0.4 * warp(15),
    marqueeWide(inner) / 4 + 2 * INSET.marquee,
  );
  return {
    across,
    front: [
      foot,
      [foot[0] + 0.12 * warp(10), chin],
      lip,
      sill,
      brow,
      visor,
      crown,
    ],
    rake: 0.22 * warp(16),
  };
}
