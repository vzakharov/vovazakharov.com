import { lerp } from '@/scene/shared/lib/ease';
import type { Point } from '@/scene/shared/lib/plane';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

/** Cells to a side of the paper's tooth, which repeats past them. */
const TEETH = 64;
/** A cell's side, in the sheet's units. */
const TOOTH = 2.4;

const Ink = roll.struct({
  /** How high the paper stands, cell by cell: a pen inks the high ones first. */
  tooth: roll.table(
    {
      slots: TEETH * TEETH,
      slotOf: ({ x, y }: Point) =>
        (Math.floor(y / TOOTH) % TEETH) * TEETH +
        (Math.floor(x / TOOTH) % TEETH),
      segmentsAt: (slot) => `${slot % TEETH}/${Math.floor(slot / TEETH)}`,
    },
    roll.uniform(0, 1),
  ),
  /** What a pen does at a point a stroke goes through. */
  at: roll.over(
    roll.key({ x: roll.int, y: roll.int }),
    roll.struct({
      /** How much ink it brings round. */
      flow: roll.normal(),
      /** Whether a ballpoint lets go of a drop, and how big. */
      drop: roll.uniform(0, 1),
      size: roll.uniform(0.5, 0.72),
    }),
  ),
});

const word = pathHash('0');

/** What the paper and the pens do, the same under every stroke that passes a place. */
export const inkRolls = rollWith(Ink, (path) => word(`cube/ink/${path}`));

/** The height, 0 to 1, of the cell of the tooth that `point` of the sheet is in. */
export const cellAt = ({ x, y }: Point): number =>
  inkRolls.tooth.at({ x: Math.max(x, 0), y: Math.max(y, 0) });

/** How high the paper stands at `point`, 0 to 1, sloping from cell to cell, each `size` units across. */
export function heightAt({ x, y }: Point, size: number): number {
  const across = Math.max(x, 0) / size;
  const down = Math.max(y, 0) / size;
  const [i, j] = [Math.floor(across), Math.floor(down)];
  const { values } = inkRolls.tooth;
  const row = (j % TEETH) * TEETH;
  const under = ((j + 1) % TEETH) * TEETH;
  const [left, right] = [i % TEETH, (i + 1) % TEETH];
  return lerp(
    lerp(values[row + left] ?? 0, values[row + right] ?? 0, across - i),
    lerp(values[under + left] ?? 0, values[under + right] ?? 0, across - i),
    down - j,
  );
}
