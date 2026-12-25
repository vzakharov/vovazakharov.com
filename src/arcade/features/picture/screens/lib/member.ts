import { type Box, type Canvas, lay, type WithInkRow } from '../../canvas';
import type { WithMember } from '../../cast';
import type { Pose } from '../../growth';
import type { Kit } from '../../kit';

/** One of a cast, in the inks of a row. */
type Inked = WithInkRow & WithMember;

/** Draws one of a kind by itself, as large as `box`: walls and floors as a square of them. */
export function drawMember(
  canvas: Canvas,
  { sheet, tiling }: Kit,
  { member, inkRow }: Inked,
  { x, y, wide, tall }: Box,
  pose: Pose,
): void {
  const { id, texture, thing } = member;
  const span = { wide: Math.round(wide), tall: Math.round(tall) };
  const picture =
    texture === null
      ? sheet.drawn(thing, pose, span)
      : tiling(
          { texture, beside: 0, variant: id % 8, pictured: pose.strides % 4 },
          span,
        );
  lay(canvas, picture, { x, y }, { inkRow });
}
