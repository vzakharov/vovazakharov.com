import { z } from 'zod';

import { roomKeySchema } from './presence';

/**
 * The sheet a player jots on, in the whole units a drawing's points are counted
 * in: 0 to `wide` from its left edge, 0 to `tall` down from its top.
 */
export const JOTTED_ON = { wide: 700, tall: 1000 } as const;

/** The most strokes a sheet has room for, and the most points all of them together. */
export const MOST_JOTTED = { strokes: 400, points: 4000 } as const;

/** What there is to draw with, a pen being any of them. */
export const PEN_KINDS = [
  'ballpoint',
  'marker',
  'pencil',
  'crayon',
  'lipstick',
] as const;

export type PenKind = (typeof PEN_KINDS)[number];

/** Drawn, or drawing, with one kind of pen, a ballpoint where none is named, in one colour, `0xRRGGBB`. */
export const withInkSchema = z.object({
  kind: z.enum(PEN_KINDS).default('ballpoint'),
  ink: z.number().int().min(0).max(0xff_ff_ff),
});

export type Inked = z.infer<typeof withInkSchema>;

/**
 * One pass of a pen: the points it went through, `x0, y0, x1, y1, …`; a dot is
 * one point. It keeps its own `kind` and `ink`, which no later change to what
 * pens a room holds may touch.
 */
const strokeSchema = withInkSchema.extend({
  points: z
    .array(z.number().int().min(0).max(JOTTED_ON.tall))
    .min(2)
    .refine(
      (points) =>
        points.length % 2 === 0 &&
        points.every((at, i) => i % 2 === 1 || at <= JOTTED_ON.wide),
      'Not points of the sheet',
    ),
});

export type Stroke = z.infer<typeof strokeSchema>;

/** How many points `strokes` go through, all of them together. */
export const pointsIn = (strokes: readonly Stroke[]): number =>
  strokes.reduce((sum, { points }) => sum + points.length / 2, 0);

/**
 * What a player drew, as their pens went and never as an image, in the order it
 * was drawn.
 */
export const strokesSchema = z
  .array(strokeSchema)
  .min(1)
  .max(MOST_JOTTED.strokes)
  .refine(
    (strokes) => pointsIn(strokes) <= MOST_JOTTED.points,
    'Too many points',
  );

export type Drawing = z.infer<typeof strokesSchema>;

<<<<<<< HEAD
/** Where the Worker answers anybody with the `Drawing` pinned in the restroom `room` names, null where none are. */
=======
/**
 * What may be done to a drawing that hangs, short of taking it down: `retired`,
 * it hangs still and nothing ever comes out of it; `hidden`, nobody is shown it
 * either, and its restroom stays taken.
 */
export const FATES = ['retired', 'hidden'] as const;

/** What has been done to a pinned drawing since, if anything: its `fate`, and when its strokes were last changed, in milliseconds since the epoch. */
export const TENDED = z.object({
  fate: z.enum(FATES).optional(),
  redrawn: z.number().int().positive().optional(),
});

export type Tended = z.infer<typeof TENDED>;

/**
 * Where the Worker answers anybody with the `STROKES` that hang in the restroom
 * `room` names, null where there are none to show, and where it is told what to
 * do to one of them by whoever can sign for it.
 */
>>>>>>> origin/main
export const DRAWING_PATH = '/drawing';

/** `DRAWING_PATH`, asked about the restroom of key `room`. */
export const drawingPathOf = (room: string): string =>
  `${DRAWING_PATH}?${new URLSearchParams({ room }).toString()}`;

/** The key of the restroom that `url`, a `drawingPathOf`, asks about. */
export const drawingRoomOf = (url: string): string =>
  roomKeySchema.parse(new URL(url).searchParams.get('room'));
