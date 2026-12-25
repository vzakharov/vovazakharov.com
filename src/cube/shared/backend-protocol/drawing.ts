import { z } from 'zod';

/**
 * The sheet a player jots on, in the whole units a drawing's points are counted
 * in: 0 to `wide` from its left edge, 0 to `tall` down from its top.
 */
export const JOTTED_ON = { wide: 700, tall: 1000 } as const;

/** The most strokes a sheet has room for, and the most points all of them together. */
export const MOST_JOTTED = { strokes: 400, points: 4000 } as const;

/** Drawn, or drawing, in one colour, `0xRRGGBB`. */
export const WITH_INK = z.object({
  ink: z.number().int().min(0).max(0xff_ff_ff),
});

export type Inked = z.infer<typeof WITH_INK>;

/**
 * One pass of a pen: the points it went through, `x0, y0, x1, y1, …`; a dot is
 * one point. It keeps its own `ink`, which no later change to how pens are
 * coloured may touch.
 */
const STROKE = WITH_INK.extend({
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

export type Stroke = z.infer<typeof STROKE>;

/**
 * What a player drew, as their pens went and never as an image, in the order it
 * was drawn.
 */
export const STROKES = z
  .array(STROKE)
  .min(1)
  .max(MOST_JOTTED.strokes)
  .refine(
    (strokes) =>
      strokes.reduce((sum, { points }) => sum + points.length / 2, 0) <=
      MOST_JOTTED.points,
    'Too many points',
  );

export type Drawing = z.infer<typeof STROKES>;

/** Where the Worker answers anybody with the `STROKES` of the drawing in the restroom its `room` names, null where none hangs. */
export const DRAWING_PATH = '/drawing';

/** `DRAWING_PATH`, asked about the restroom of key `room`. */
export const drawingPathOf = (room: string): string =>
  `${DRAWING_PATH}?${new URLSearchParams({ room }).toString()}`;
