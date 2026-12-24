import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { planted } from '@/cube/entities/world';

/** The least time between two frames of footage, in ms. */
export const FOOTAGE_EVERY = 80;
/** How much of the detail of the screen it is shown on footage has, each way. */
export const FOOTAGE_DETAIL = 0.6;

/** How long a tear stays, in ms, and in how many such stretches there is one. */
const TORN_FOR = 160;
const TORN_ONCE_IN = 30;

const unit = roll.uniform(0, 1);

/** The tears of the footage, by the stretch of the shared clock. */
const Tears = roll.over(
  roll.key({ stretch: roll.int }),
  roll.struct({
    strike: roll.pick(TORN_ONCE_IN),
    /** Where it starts, down the picture, and how much of that it takes. */
    top: unit,
    tall: roll.uniform(0.02, 0.12),
    /** How far its rows slide, of the picture's width. */
    aside: roll.uniform(-0.04, 0.04),
  }),
);

const tears = rollWith(Tears, pathHash(`${planted.seed}/footage`));

/** Slides a few rows of the picture `context` holds aside, now and then, as `epochMs` has it. */
export function tear(context: CanvasRenderingContext2D, epochMs: number): void {
  const { strike, top, tall, aside } = tears.at({
    stretch: Math.floor(epochMs / TORN_FOR),
  });
  if (strike !== 0) return;
  const { canvas } = context;
  const { width, height } = canvas;
  const [from, rows] = [Math.floor(top * height), Math.ceil(tall * height)];
  context.drawImage(
    canvas,
    0,
    from,
    width,
    rows,
    aside * width,
    from,
    width,
    rows,
  );
}
