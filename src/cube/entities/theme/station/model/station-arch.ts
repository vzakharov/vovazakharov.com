import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { METRE } from '@/cube/shared/lib/room-shape';
import type {
  Arch,
  ArchBlocks,
  ArchShape,
  OnArch,
} from '@/cube/shared/structure';

import { stationDyes, stationLook } from './station-look';

/** How many faces a quarter of a curve is drawn with. */
const HALF_FACES = 14;

/** The points `curve` puts at even turns of a quarter circle, from 0 to 1 of it. */
const ellipseAt = (curve: (turn: number) => OnArch): OnArch[] =>
  Array.from({ length: HALF_FACES + 1 }, (_, nth) =>
    curve((Math.PI / 2) * (nth / HALF_FACES)),
  );

/** How much of half of a square arch its rounded corner takes. */
const ROUNDED = 0.24;

/** How much of a pointed arch is straight, which is what gives it its point. */
const POINTED_BEND = 0.5;

/**
 * The arches a station may have: a round one, one hardly bent, a pointed one, a
 * square one with its corners rounded, and one in steps. Each is over the eyes
 * of a body as near its pier as a body gets.
 */
const SHAPES = [
  {
    spring: 1.33 * METRE,
    apex: 2.09 * METRE,
    half: ellipseAt((turn) => [1 - Math.cos(turn), Math.sin(turn)]),
  },
  {
    spring: 1.7 * METRE,
    apex: 2.09 * METRE,
    half: ellipseAt((turn) => {
      const along = turn / (Math.PI / 2);
      return [along, 1 - (1 - along) ** 2];
    }),
  },
  {
    spring: 1.5 * METRE,
    apex: 2.1 * METRE,
    half: ellipseAt((turn) => {
      const along = 1 - Math.cos(turn);
      return [
        along,
        (1 - POINTED_BEND) * Math.sin(turn) + POINTED_BEND * along,
      ];
    }),
  },
  {
    spring: 1.58 * METRE,
    apex: 2.09 * METRE,
    half: [
      ...ellipseAt((turn) => [ROUNDED * (1 - Math.cos(turn)), Math.sin(turn)]),
      [1, 1],
    ],
  },
  {
    spring: 1.62 * METRE,
    apex: 2.08 * METRE,
    half: [
      [0, 0],
      [0.09, 0],
      [0.09, 0.36],
      [0.21, 0.36],
      [0.21, 0.7],
      [0.37, 0.7],
      [0.37, 1],
      [1, 1],
    ],
  },
] as const satisfies readonly ArchShape[];

/**
 * How the blocks of an arch are coloured out of a station's three dyes: all
 * dark, dark by turns with what the walls are or with what is bright, or bright
 * under a dark crown.
 */
const COLOURINGS = [
  ([, dark, bright]) => ({ blocks: [dark, dark], keystone: bright }),
  ([wall, dark, bright]) => ({ blocks: [dark, wall], keystone: bright }),
  ([, dark, bright]) => ({ blocks: [dark, bright], keystone: dark }),
  ([, dark, bright]) => ({ blocks: [bright, bright], keystone: dark }),
] as const satisfies ReadonlyArray<
  (dyes: ReturnType<typeof stationDyes>) => ArchBlocks
>;

const Arches = roll.struct({
  arch: roll.struct({
    shape: roll.pick(SHAPES.length),
    colouring: roll.pick(COLOURINGS.length),
  }),
});

/** The arches of a station, by the station's own word. */
export function stationArch(seed: number): Arch {
  const { shape, colouring } = rollWith(Arches, pathHash(String(seed))).arch;
  const colours = COLOURINGS[colouring] ?? COLOURINGS[0];
  return {
    ...(SHAPES[shape] ?? SHAPES[0]),
    ...colours(stationDyes(stationLook(seed))),
  };
}
