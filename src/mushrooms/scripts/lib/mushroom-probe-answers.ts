/**
 * The schemas `__probe`'s answers are parsed with, derived from the model's own
 * arrays, so the caller runs under tsx, which resolves the model's imports.
 */

import { z } from 'zod';

import {
  type Camera as ModelCamera,
  GAITS,
  SHELTER_SEATS,
  TOWARDS,
} from '@/mushrooms/shared/world';
import {
  INSECT_KINDS,
  type Perch as ModelPerch,
  type PerchKind,
  SIDES,
} from '@/mushrooms/entities/insect/index.node-safe';
import { MUSHROOM_SPECIES } from '@/mushrooms/entities/mushroom/index.node-safe';

export const stateSchema = z.object({
  picking: z.boolean(),
  furnishing: z.boolean(),
  /** One per mushroom, in the meadow's order. */
  houses: z.array(
    z.object({ windows: z.array(z.string()), door: z.boolean() }),
  ),
  selected: z.string().nullable(),
  mushrooms: z.array(z.string()),
  /** Each mushroom's species, in the meadow's order. */
  species: z.array(z.enum(MUSHROOM_SPECIES)),
  mapOpen: z.boolean(),
  clock: z.number(),
});
export const pointSchema = z.object({ x: z.number(), y: z.number() });
<<<<<<< HEAD
=======
export type Point = z.infer<typeof pointSchema>;
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
/** A flower by its id, at a point. */
export const flowerAtSchema = pointSchema.extend({ id: z.string() });
/** `__probe.map()`: as last drawn, the map's centre (plane, clump sizes), middle and scale (CSS px, a clump size), and where its flowers, the child and his heading show (CSS px). */
export const mapShownSchema = z.object({
  open: z.boolean(),
  drawn: z
    .object({
      centre: pointSchema,
      middle: pointSchema,
      scale: z.number(),
      things: z.number(),
      flowers: z.array(flowerAtSchema),
      child: pointSchema,
      ahead: pointSchema,
    })
    .nullable(),
});
/** `__probe.scene.layout.camera`, parsing to the model's camera. */
export const cameraSchema = z.object({
  width: z.number(),
  height: z.number(),
  groundTop: z.number(),
  ground: z.number(),
  world: z.number(),
  midline: z.number(),
  unit: z.number(),
}) satisfies z.ZodType<ModelCamera>;
/** A box on screen, in CSS px. */
export const boxSchema = pointSchema.extend({
  width: z.number(),
  height: z.number(),
});
/** One schema per kind of perch, each parsing to the model's perch of that kind. */
const PERCHES = {
  flower: z.object({ kind: z.literal('flower'), id: z.string() }),
  cap: z.object({ kind: z.literal('cap'), id: z.string() }),
  air: z.object({ kind: z.literal('air'), id: z.string() }),
  shelter: z.object({
    kind: z.literal('shelter'),
    id: z.string(),
    seat: z.literal(SHELTER_SEATS),
  }),
  away: z.object({ kind: z.literal('away'), side: z.enum(SIDES) }),
} satisfies {
  [Kind in PerchKind]: z.ZodType<Extract<ModelPerch, { kind: Kind }>>;
};
const perchSchema = z.discriminatedUnion('kind', [
  PERCHES.flower,
  PERCHES.cap,
  PERCHES.air,
  PERCHES.shelter,
  PERCHES.away,
]);
export const insectsSchema = z.array(
  z.object({
    id: z.string(),
    kind: z.enum(INSECT_KINDS),
    legs: z.number(),
    from: perchSchema,
    to: perchSchema,
    departs: z.number(),
    arrives: z.number(),
    leaves: z.number(),
    /** Whether the crop shows it, where a finger can reach it. */
    inSight: z.boolean(),
  }),
);
export const shownInsectSchema = pointSchema
  .extend({
    at: pointSchema,
    end: pointSchema.nullable(),
    /** How far its open wings span as drawn this frame, in CSS px. */
    span: z.number(),
    tappedAt: z.number().nullable(),
  })
  .nullable();
/** `__probe.drawnAt()` and `__probe.boundAt()`: a plane point per insect, in the clump's size, by id. */
export const insectPointsSchema = z.record(z.string(), pointSchema);
export const controlsSchema = z.object({
  plus: pointSchema,
  minus: pointSchema,
  map: pointSchema,
  gait: pointSchema,
  picker: z.array(pointSchema),
  house: pointSchema,
  housePicker: z.array(pointSchema),
  releases: z.record(z.enum(INSECT_KINDS), pointSchema),
});
export type Controls = z.infer<typeof controlsSchema>;
/** `__probe.eye()`: the eye on the plane, in the clump's size, its heading in radians, and the screen in CSS px. */
export const eyeSchema = z.object({
  x: z.number(),
  y: z.number(),
  heading: z.number(),
  walked: z.number(),
  /** How a ground drag moves the eye: in steps, or flying with the finger. */
  gait: z.enum(GAITS),
  /** The camera's scroll down the screen, in CSS px: the walk's bob, never above 0. */
  bob: z.number(),
  /** Footsteps sounded since the probe went in. */
  steps: z.number(),
  width: z.number(),
  height: z.number(),
  unit: z.number(),
});
/** `__probe.sun()`: the sun's middle across the screen, `null` while the view leaves it out. */
export const sunSchema = z.number().nullable();
/** `__probe.dusk()`: how far toward dusk the meadow shows, 0 to 1, and which way the light is turning. */
export const duskShownSchema = z.object({
  level: z.number(),
  toward: z.enum(TOWARDS),
});
/** `__probe.sunAt()`: the sun's, or the moon's, screen point, `null` while it stands off the screen. */
export const sunAtSchema = z
  .object({ x: z.number(), y: z.number() })
  .nullable();
/** `__probe.fireflies()`: each lit firefly by its place in the dozen, on the screen in CSS px, its host and its flare, 0 to 1. */
export const firefliesSchema = z.array(
  pointSchema.extend({
    index: z.number(),
    host: z.string().nullable(),
    flare: z.number(),
  }),
);
/** `__probe.hitches()`: how long each lawn-tending call and each perch re-sight since the last call took, in ms. */
export const hitchesSchema = z.object({
  tend: z.array(z.number()),
  see: z.array(z.number()),
});
/** `__probe.tendFrames()`: each frame since the last call whose update ran a lawn-tending call, its update ms and the tending calls' share. */
export const tendFramesSchema = z.array(
  z.object({ ms: z.number(), tend: z.number() }),
);
/** `__probe.windows(id)`, its reaches in CSS px. */
export const windowsSchema = z.object({
  reaches: z.array(pointSchema.extend({ r: z.number() })),
  capLeft: z.number(),
});
const maybeSchema = z.number().nullable();
/** `__probe.worm(id)`, its girth in CSS px as painted at the last frame. */
export const wormSchema = z.object({
  tappedAt: maybeSchema,
  from: maybeSchema,
  to: maybeSchema,
  trips: z.number(),
  phase: z.enum(['out', 'crawl', 'in', 'peek']).nullable(),
  head: pointSchema.nullable(),
  girth: maybeSchema,
  /** How open the tapped window and the one it crawls to are, 0 shut to 1. */
  fromOpen: z.number(),
  toOpen: z.number(),
});
export const mouseSchema = z.object({
  tappedAt: z.number().nullable(),
  out: z.number(),
  /** In CSS px, as painted at the last frame: 0 with no door. */
  head: z.number(),
  door: z.number(),
});
/** Which mushroom's door a run left, and which one's it is bound for. */
export const runEndsSchema = z.object({ from: z.string(), to: z.string() });
export const runsSchema = z.array(
  pointSchema.extend(runEndsSchema.shape).extend({
    elapsed: z.number(),
    shown: z.boolean(),
    depth: z.number(),
    width: z.number().nullable(),
  }),
);
export const miceSchema = z.record(z.string(), z.number());
export const topSchema = z.string().nullable();
export const poseSchema = z
  .object({ mushroom: z.number(), house: z.number(), shown: z.boolean() })
  .nullable();
export const flowerSchema = flowerAtSchema.nullable();
export const showerSchema = z.object({
  span: z.object({ startedAt: z.number(), stopsAt: z.number() }).nullable(),
  raining: z.boolean(),
  wetness: z.number(),
  rainbow: z.number(),
  drops: z.number(),
  closing: z.number(),
  tapped: z.number().nullable(),
  /** Fliers on the meadow, and those seated under a cap. */
  fliers: z.number(),
  sheltering: z.number(),
  /** Seats under the caps in reach, two a cap wide enough. */
  shelters: z.number(),
});
export const cloudsSchema = z.array(pointSchema.nullable());
export const sproutsSchema = z.object({
  /** Whether the flower picker is open. */
  planting: z.boolean(),
  spores: z.array(
    z.object({
      id: z.string(),
      parent: z.string(),
      shown: z.boolean(),
      at: pointSchema.nullable(),
      apart: z.number().nullable(),
    }),
  ),
  sprouts: z.array(
    z.object({
      id: z.string(),
      parent: z.string(),
      ofParent: z.boolean(),
      at: z.number(),
      shown: z.boolean(),
      scale: z.number(),
      apart: z.number().nullable(),
    }),
  ),
});
