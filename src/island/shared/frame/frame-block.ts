import { f32, wgsl } from '@/gpu/shared/shader';

import { HOUR_SECONDS } from '@/nature/shared/swell';

import { R } from '@/island/shared/globe';

import type { FrameView } from './layer';
import { cameraAxes, NEAR, viewProjection } from './projection';
import { shadePlacement } from './shade-map';

/**
 * The uniform block every layer's pipelines read as group 0, binding 0, field
 * by field in buffer order: the packing and the WGSL struct are both derived
 * from this list. Every field is whole `vec4f`s, and every position and
 * direction in it is in world axes about the eye.
 */
const FIELDS = [
  {
    name: 'viewProjection',
    type: 'mat4x4f',
    floats: 16,
    doc: 'Metres about the eye to clip: reverse-Z, clip z / w = FRAME_NEAR / view depth.',
  },
  {
    name: 'right',
    type: 'vec4f',
    floats: 4,
    doc: "Screen-right, as long as half the screen's width at one metre ahead.",
  },
  {
    name: 'upward',
    type: 'vec4f',
    floats: 4,
    doc: "Screen-up, as long as half the screen's height at one metre ahead.",
  },
  { name: 'forward', type: 'vec4f', floats: 4, doc: 'The way the eye looks.' },
  {
    name: 'zenith',
    type: 'vec4f',
    floats: 4,
    doc: "Up at the eye; w is the eye's height over the sea, metres.",
  },
  {
    name: 'sun',
    type: 'vec4f',
    floats: 4,
    doc: 'Towards the sun; w is the daylight under the eye, 1 by day, 0 by night.',
  },
  { name: 'moon', type: 'vec4f', floats: 4, doc: 'Towards the moon.' },
  {
    name: 'sunLamp',
    type: 'vec4f',
    floats: 4,
    doc: 'The sun on a surface square to it, per unit of what a layer has it lay.',
  },
  { name: 'moonLamp', type: 'vec4f', floats: 4, doc: 'The moon, likewise.' },
  {
    name: 'skyLamp',
    type: 'vec4f',
    floats: 4,
    doc: "The sky's fill on a surface facing the zenith.",
  },
  {
    name: 'skyByDay',
    type: 'vec4f',
    floats: 4,
    doc: "The sky's fill in full day: its colour, and in w its strength.",
  },
  {
    name: 'skyByNight',
    type: 'vec4f',
    floats: 4,
    doc: "The sky's fill in full night, likewise.",
  },
  {
    name: 'twilight',
    type: 'vec4f',
    floats: 4,
    doc: "The sines of the sun's elevation where night ends (x) and day is full (y).",
  },
  {
    name: 'groundLamp',
    type: 'vec4f',
    floats: 4,
    doc: "The ground's fill on a surface facing away from it.",
  },
  {
    name: 'viewport',
    type: 'vec4f',
    floats: 4,
    doc: "The target's width and height, device pixels, and one over each.",
  },
  {
    name: 'clock',
    type: 'vec4f',
    floats: 4,
    doc: 'Seconds into the hour.',
  },
  {
    name: 'shadeEast',
    type: 'vec4f',
    floats: 4,
    doc: "The cloud shade map's east; w is the eye's metres east of its near square's centre.",
  },
  {
    name: 'shadeNorth',
    type: 'vec4f',
    floats: 4,
    doc: "The map's north; w is the eye's metres north of its near square's centre.",
  },
  {
    name: 'shadeFar',
    type: 'vec4f',
    floats: 4,
    doc: "The eye's metres east and north of the far square's centre.",
  },
] as const;

type FieldName = (typeof FIELDS)[number]['name'];

/** The bytes of the block. */
export const FRAME_BLOCK_BYTES =
  FIELDS.reduce((sum, { floats }) => sum + floats, 0) *
  Float32Array.BYTES_PER_ELEMENT;

/** The float in the packed block where field `name` starts. */
export const frameFieldAt = (name: FieldName): number => {
  let offset = 0;
  for (const field of FIELDS) {
    if (field.name === name) return offset;
    offset += field.floats;
  }
  throw new Error(`The frame block has no field ${name}`);
};

/** `value` taken into `[0, period)`. */
const into = (value: number, period: number) =>
  ((value % period) + period) % period;

/** `view` as the uniform buffer holds it. */
export function packFrame(view: FrameView): Float32Array<ArrayBuffer> {
  const {
    viewport,
    forward,
    up,
    fov,
    zenith,
    sun,
    moon,
    day,
    lamps,
    skyFill,
    seconds,
  } = view;
  const { width, height } = viewport;
  const aspect = width / Math.max(1, height);
  const axes = cameraAxes(forward, up);
  const tall = Math.tan(fov / 2);
  const wide = tall * aspect;
  const shade = shadePlacement(view);
  const values: Record<FieldName, ArrayLike<number>> = {
    viewProjection: viewProjection(axes, fov, aspect),
    right: [...axes.right.map((x) => x * wide), 0],
    upward: [...axes.up.map((x) => x * tall), 0],
    forward: [...axes.forward, 0],
    zenith: [...zenith, view.height],
    sun: [...sun, day],
    moon: [...moon, 0],
    sunLamp: [...lamps.sun, 0],
    moonLamp: [...lamps.moon, 0],
    skyLamp: [...lamps.sky, 0],
    skyByDay: [...skyFill.day.colour, skyFill.day.strength],
    skyByNight: [...skyFill.night.colour, skyFill.night.strength],
    twilight: [skyFill.below, skyFill.above, 0, 0],
    groundLamp: [...lamps.ground, 0],
    viewport: [width, height, 1 / width, 1 / height],
    clock: [into(seconds, HOUR_SECONDS), 0, 0, 0],
    shadeEast: [...shade.east, shade.near[0]],
    shadeNorth: [...shade.north, shade.near[1]],
    shadeFar: [...shade.far, 0, 0],
  };
  const data = new Float32Array(FRAME_BLOCK_BYTES / 4);
  let offset = 0;
  for (const { name, floats } of FIELDS) {
    data.set(values[name], offset);
    offset += floats;
  }
  return data;
}

/**
 * `struct Frame` and `frame`, the block bound at group 0, binding 0, with the
 * two lengths a shader reads beside it: the near plane and the planet's
 * radius, metres.
 */
export const FRAME_BLOCK = wgsl(
  'island/shared/frame/frame-block',
  /* wgsl */ `
const FRAME_NEAR = ${f32(NEAR)};
const PLANET_RADIUS = ${f32(R)};

struct Frame {
${FIELDS.map(({ name, type, doc }) => `  /// ${doc}\n  ${name}: ${type},`).join('\n')}
};

@group(0) @binding(0) var<uniform> frame: Frame;
`,
);
