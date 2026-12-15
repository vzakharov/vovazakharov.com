import { f32, wgsl } from '@/gpu/shared/shader';

import {
  cross,
  dot,
  latLonToUnit,
  northAt,
  unitToLatLon,
  type Vec3,
} from '@/island/shared/globe';

import type { Eyed, Situated, Sunlit } from './layer';

/**
 * The cloud shade's map: texels a side of each of its two squares, and how
 * far each reaches from its centre, metres — the near one to draw a heap's
 * shadow, the far one the mean of a field's out to where the eye sees from
 * high up.
 */
export const SHADE_MAP = { texels: 1024, near: 40_000, far: 600_000 } as const;

/**
 * The map lies on the plane square to a place this many radians of latitude
 * and longitude to a side near the eye, so its axes hold still as the eye
 * moves and turn only as it passes into the next.
 */
const ANCHOR_STEP = (0.05 * Math.PI) / 180;

const anchored = (angle: number) =>
  Math.round(angle / ANCHOR_STEP) * ANCHOR_STEP;

/** The map's texture: one layer a square, each column's cloud. */
export const SHADE_FORMAT = 'rg16float';

/**
 * Where the map lies for the eye `eye` under `zenith`: its east and north
 * axes, and where the eye stands from each square's centre, metres along
 * them. Each centre is a whole number of texels along both axes, so a shadow
 * holds its texels as the eye moves rather than crawling across them.
 */
export function shadePlacement({
  eye,
  zenith,
}: Eyed & { readonly zenith: Vec3 }): {
  readonly east: Vec3;
  readonly north: Vec3;
  readonly near: readonly [number, number];
  readonly far: readonly [number, number];
} {
  const { lat, lon } = unitToLatLon(zenith);
  const anchor = latLonToUnit({ lat: anchored(lat), lon: anchored(lon) });
  const north = northAt(anchor);
  const east = cross(north, anchor);
  const from = (reach: number): readonly [number, number] => {
    const texel = (2 * reach) / SHADE_MAP.texels;
    const off = (metres: number) => metres - Math.round(metres / texel) * texel;
    return [off(dot(eye, east)), off(dot(eye, north))];
  };
  return { east, north, near: from(SHADE_MAP.near), far: from(SHADE_MAP.far) };
}

/**
 * A square holds its vertical columns as the eye turns. Only its snapped
 * centre, axes, height and cloud drift can change them. The shadow lookup
 * applies the sun's direction each frame. At 6 m/s the wind moves under
 * a tenth of a near texel in a second. A 150 m climb shifts the rim by
 * less than two percent of a texel on either square.
 */
export function shadeRefresh(square: 'near' | 'far') {
  type View = Situated & Sunlit & { readonly zenith: Vec3 };
  let last: {
    seconds: number;
    height: number;
    centre: readonly number[];
  } | null = null;
  return ({ eye, zenith, height, sun, seconds }: View): boolean => {
    if (dot(sun, zenith) <= 0) return false;
    const placement = shadePlacement({ eye, zenith });
    const { east, north } = placement;
    const [x, y] = placement[square];
    const centre = [...east, ...north, dot(eye, east) - x, dot(eye, north) - y];
    const previous = last;
    if (
      previous !== null &&
      Math.abs(seconds - previous.seconds) < 1 &&
      Math.abs(height - previous.height) < 150 &&
      centre.every((value, i) => value === previous.centre[i])
    )
      return false;
    last = { seconds, height, centre };
    return true;
  };
}

/** The map's numbers as `shade.wgsl` reads them, and the layer that bakes it. */
export const SHADE_NUMBERS = wgsl(
  'island/shared/frame/shade-map',
  /* wgsl */ `
const SHADE_TEXELS = ${f32(SHADE_MAP.texels)};
const SHADE_NEAR = ${f32(SHADE_MAP.near)};
const SHADE_FAR = ${f32(SHADE_MAP.far)};
`,
);
