/**
 * The frames `air-frames.ts` writes: the sky from five heights under five
 * suns, each as a dome and as a panorama of the horizon, and a strip of
 * ridges at four distances under each sun.
 */

import type { WithFile } from '@/kernel/shared/typings';

import { AIR } from '@/nature/shared/air';

import type { Lit, Shot } from './air-page';

/** The cube's planet, so its sky and these tables describe one air. */
export const GROUND = 6_360_000;
/**
 * The sun's irradiance above the air in the film's units: a white matte face
 * square to it there shows the cube's sun peak, 8.
 */
const LIGHT = 8 * Math.PI;
/** The cube's daylight exposure, which every gain below multiplies. */
const EXPOSURE = 0.3;

const HEIGHTS = [
  { label: '2m', metres: 2 },
  { label: '2km', metres: 2000 },
  { label: '30km', metres: 30_000 },
  { label: '300km', metres: 300_000 },
  { label: '20000km', metres: 20_000_000 },
] as const;

/**
 * The suns, degrees above level at the eye, and what each multiplies the
 * daylight exposure by so its frame sits on the film: a camera's own change
 * of exposure from noon to dusk.
 */
const SUNS = [
  { label: 'p60', degrees: 60, gain: 1 },
  { label: 'p09', degrees: 9, gain: 2 },
  { label: 'p02', degrees: 2, gain: 5 },
  { label: 'm03', degrees: -3, gain: 60 },
  { label: 'm12', degrees: -12, gain: 20_000 },
] as const;

const radians = (degrees: number): number => (degrees * Math.PI) / 180;
const NO_RIDGES = [0, 0, 0, 0] as const;
const RIDGES = [1000, 10_000, 50_000, 200_000] as const;
/** The air's top, metres: an eye above it looks down at the planet. */
const AIR_TOP = AIR.top;

/** How far below level the horizon lies from `height`, radians. */
const dip = (height: number): number => Math.acos(GROUND / (GROUND + height));

/**
 * A dome's reach from its centre and which way it looks: up to a little past
 * the horizon from inside the air, down at the whole planet and its limb from
 * above it.
 */
function domeLens(height: number): readonly [number, number] {
  if (height <= AIR_TOP) return [Math.PI / 2 + dip(height) + radians(3), 1];
  const limb = Math.PI / 2 - dip(height);
  return [Math.min(Math.PI / 2, limb * 1.3), -1];
}

/** A panorama's half height, radians: the air's whole depth at the horizon, with room. */
function panoramaHalf(height: number): number {
  const far = Math.sqrt(height * (2 * GROUND + height));
  const air = Math.atan2(AIR_TOP, Math.max(far, AIR_TOP));
  return Math.min(radians(30), Math.max(air * 2.5, radians(0.4)));
}

export type Framed = Readonly<WithFile> & { readonly shot: Shot };

export const FRAMES: readonly Framed[] = SUNS.flatMap((sun) => {
  const inside = {
    ground: GROUND,
    sun: sun.degrees,
    light: LIGHT,
    exposure: EXPOSURE * sun.gain,
  };
  const skies = HEIGHTS.flatMap(({ label, metres }): Framed[] => {
    // An eye above the air has the planet's sunlit side in view whatever the
    // sun's height where it floats, so it keeps the daylight exposure.
    const lit = metres > AIR_TOP ? { ...inside, exposure: EXPOSURE } : inside;
    return framedSkies(lit, `${label}-sun-${sun.label}`, metres);
  });
  return [
    ...skies,
    {
      file: `ridges-2m-sun-${sun.label}.jpg`,
      shot: {
        ...inside,
        kind: 'ridges',
        height: 2,
        size: [1280, 320],
        lens: [0, 0],
        ridges: RIDGES,
      },
    },
  ];
});

function framedSkies(lit: Lit, name: string, metres: number): Framed[] {
  return [
    {
      file: `dome-${name}.jpg`,
      shot: {
        ...lit,
        kind: 'dome',
        height: metres,
        size: [640, 640],
        lens: domeLens(metres),
        ridges: NO_RIDGES,
      },
    },
    {
      file: `panorama-${name}.jpg`,
      shot: {
        ...lit,
        kind: 'panorama',
        height: metres,
        size: [1280, 400],
        lens: [panoramaHalf(metres), -dip(metres)],
        ridges: NO_RIDGES,
      },
    },
  ];
}

/** The sky the cube's own fit is compared with: its eye, its sun, per unit of sunlight. */
export const PROBE: Shot = {
  kind: 'dome',
  ground: GROUND,
  height: 2,
  sun: 9,
  light: 1,
  exposure: 1,
  size: [37, 19],
  lens: [0, 0],
  ridges: NO_RIDGES,
};

/** Moves of the eye and the sun a redraw is timed over. */
export const TIMED: readonly Shot[] = [2, 500, 30_000, 300_000, 20_000_000].map(
  (height, index) => ({ ...PROBE, height, sun: 40 - index * 11 }),
);
