import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { planted } from '@/cube/entities/world';

/** How much a camera sees from top to bottom, in radians: more than an eye does. */
export const CCTV_FOV = (84 * Math.PI) / 180;

/** The least time between two frames of footage, in ms. */
export const FOOTAGE_EVERY = 80;
/** How much of the detail of the screen it is shown on footage has, each way. */
export const FOOTAGE_DETAIL = 0.6;

/** How long a tear stays, in ms, and in how many such stretches there is one. */
const TORN_FOR = 160;
const TORN_ONCE_IN = 30;

/** The tears of the footage, by the stretch of the shared clock. */
const Footage = roll.struct({
  tears: roll.over(
    roll.key({ stretch: roll.int }),
    roll.struct({
      strike: roll.pick(TORN_ONCE_IN),
      /** Where it starts, down the picture, and how much of that it takes. */
      top: roll.uniform(0, 1),
      tall: roll.uniform(0.02, 0.12),
      /** How far its rows slide, of the picture's width. */
      aside: roll.uniform(-0.04, 0.04),
    }),
  ),
});

const { tears } = rollWith(Footage, pathHash(planted.seed));

/** The tear footage has at `epochMs`; null most of the time. */
export function tornAt(epochMs: number) {
  const rolled = tears.at({ stretch: Math.floor(epochMs / TORN_FOR) });
  return rolled.strike === 0 ? rolled : null;
}

/** Slides the rows torn at `epochMs`, if any are, of the picture `context` holds. */
export function tear(context: CanvasRenderingContext2D, epochMs: number): void {
  const torn = tornAt(epochMs);
  if (torn === null) return;
  const { canvas } = context;
  const { width, height } = canvas;
  const from = Math.floor(torn.top * height);
  const rows = Math.ceil(torn.tall * height);
  const slid = torn.aside * width;
  context.drawImage(canvas, 0, from, width, rows, slid, from, width, rows);
}
