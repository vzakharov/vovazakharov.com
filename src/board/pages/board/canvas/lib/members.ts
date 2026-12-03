import type { Rect } from '../../camera/index.ts';

type Placed = { id: string; rect: Rect };

/**
 * The ids of what a zone holds: every other item whose rect lies wholly inside
 * the zone's, so a zone inside a zone carries what its own box holds too.
 * Rects are the nodes' as drawn, since a sticky's height is its text's.
 */
export function membersOf(
  zone: Placed,
  all: readonly Placed[],
  tolerance = 1,
): string[] {
  const { x, y, width, height } = zone.rect;
  return all
    .filter(
      ({ id, rect }) =>
        id !== zone.id &&
        rect.x >= x - tolerance &&
        rect.y >= y - tolerance &&
        rect.x + rect.width <= x + width + tolerance &&
        rect.y + rect.height <= y + height + tolerance,
    )
    .map(({ id }) => id);
}
