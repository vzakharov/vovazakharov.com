import type { Surface } from '@/cube/shared/lib/surface';
import type { Quad, Vec3 } from '@/cube/entities/world';

import type { Sheet, Tools } from '../../tools';
import {
  glassWide,
  innerWide,
  INSET,
  marqueeWide,
  type Outline,
  type Point,
} from './outline';

/** What a cabinet is painted: its sides, its bands, their edging, and what is alike on all. */
export type Colours = Record<
  'body' | 'art' | 'edge' | 'panel' | 'black' | 'steel',
  number
>;

/** How far what is stuck on a face stands off it, clear of depth fighting. */
export const SEEN_FROM = 0.003;

/** How far a side's edge stands proud of the front between the two. */
const PROUD = 0.03;

/** What a coin slot shines. */
const COIN = 0xff_70_20;

/** A rectangle `wide` across on the middle of the front from `from` to `to`, `inset` off its ends. */
function setIn(
  [z0, y0]: Point,
  [z1, y1]: Point,
  wide: number,
  inset: number,
): Sheet {
  const length = Math.hypot(z1 - z0, y1 - y0);
  const [dz, dy] = [(z1 - z0) / length, (y1 - y0) / length];
  const at = (x: number, along: number): Vec3 => [
    x,
    y0 + dy * along - dz * SEEN_FROM,
    z0 + dz * along + dy * SEEN_FROM,
  ];
  const [low, high, half] = [inset, length - inset, wide / 2];
  return [at(-half, low), at(half, low), at(half, high), at(-half, high)];
}

/** The front between two of its points, from `x0` to `x1`. */
const strip = (
  x0: number,
  x1: number,
  [z0, y0]: Point,
  [z1, y1]: Point,
): Sheet => [
  [x0, y0, z0],
  [x1, y0, z0],
  [x1, y1, z1],
  [x0, y1, z1],
];

/** The face at `x` between two steps up its back edge and two up its front, seen from the side `toward` is on. */
function flank(
  x: number,
  toward: number,
  [back0, back1]: readonly [Point, Point],
  [front0, front1]: readonly [Point, Point],
): Sheet {
  const at = ([z, y]: Point): Vec3 => [x, y, z];
  return toward > 0
    ? [at(front0), at(back0), at(back1), at(front1)]
    : [at(back0), at(front0), at(front1), at(back1)];
}

/** Where the sides' edge is in front of the front's point `nth`. */
const rimOf = ([z, y]: Point, nth: number): Point => [
  z + (nth < 2 ? 0 : PROUD),
  y,
];

/** A cabinet of `outline`, the faces a machine is known by first, as `CABINETS` orders them. */
export function cabinet(
  { sheet }: Tools,
  { across, front, rake }: Outline,
  { body, art, edge, panel, black, steel }: Colours,
): Quad[] {
  const half = across / 2;
  const inner = innerWide(across);
  const [foot, chin, lip, sill, brow, visor, crown] = front;
  const leant = ([x, y, z]: Vec3): Vec3 => [x + rake * (y - foot[1]), y, z];
  const made = ([a, b, c, d]: Sheet, surface: Surface, paint: number): Quad[] =>
    sheet([leant(a), leant(b), leant(c), leant(d)], surface, paint);

  const steps = front.slice(1).map((high, nth) => {
    const low = front[nth] ?? foot;
    return {
      nth,
      low,
      high,
      lowRim: rimOf(low, nth),
      highRim: rimOf(high, nth + 1),
    };
  });

  const lower = chin[1] - foot[1];
  /** The band up a side's lower part, a quarter as wide as long. */
  const band = (side: number): Sheet => {
    const x = side * (half + SEEN_FROM);
    const [low, long] = [foot[1] + lower * 0.1, lower * 0.8];
    const middle = foot[0] / 2;
    const [near, far] = [middle + long / 8, middle - long / 8];
    const at = (z: number, y: number): Vec3 => [x, y, z];
    return side > 0
      ? [at(far, low), at(far, low + long), at(near, low + long), at(near, low)]
      : [
          at(near, low),
          at(near, low + long),
          at(far, low + long),
          at(far, low),
        ];
  };

  const door = Math.min(0.26, lower * 0.45);
  const plate = (
    [x, y]: readonly [number, number],
    [long, tall]: readonly [number, number],
    out: number,
  ): Sheet =>
    strip(
      x,
      x + long,
      [foot[0] + (chin[0] - foot[0]) * ((y - foot[1]) / lower) + out, y],
      [
        foot[0] + (chin[0] - foot[0]) * ((y + tall - foot[1]) / lower) + out,
        y + tall,
      ],
    );
  const doorAt = foot[1] + lower * 0.3;

  return [
    made(setIn(sill, brow, glassWide(inner), INSET.glass), 'screen', art),
    made(setIn(visor, crown, marqueeWide(inner), INSET.marquee), 'screen', art),
    made(setIn(lip, sill, inner - 0.05, 0.015), 'plastic', panel),
    made(band(1), 'plastic', art),
    made(band(-1), 'plastic', art),
    ...steps.flatMap(({ nth, low, high, lowRim, highRim }) => [
      made(
        strip(-inner / 2, inner / 2, low, high),
        'wood',
        nth === 0 ? body : black,
      ),
      ...[1, -1].flatMap((side) => [
        made(
          flank(
            side * half,
            side,
            [
              [0, low[1]],
              [0, high[1]],
            ],
            [lowRim, highRim],
          ),
          'wood',
          body,
        ),
        made(
          side > 0
            ? strip(inner / 2, half, lowRim, highRim)
            : strip(-half, -inner / 2, lowRim, highRim),
          'plastic',
          edge,
        ),
        ...(nth < 2 || nth > 4
          ? []
          : [
              made(
                flank(
                  (side * inner) / 2,
                  -side,
                  [low, high],
                  [lowRim, highRim],
                ),
                'wood',
                black,
              ),
            ]),
      ]),
    ]),
    made(strip(-half, half, rimOf(crown, 6), [0, crown[1]]), 'wood', body),
    made(strip(-half, half, [0, crown[1]], [0, foot[1]]), 'wood', body),
    made(plate([-door / 2, doorAt], [door, door], SEEN_FROM), 'metal', steel),
    ...[-door / 3, door / 6].map((x) =>
      made(
        plate(
          [x, doorAt + door * 0.55],
          [door / 6, door * 0.25],
          2 * SEEN_FROM,
        ),
        'screen',
        COIN,
      ),
    ),
  ].flat();
}
