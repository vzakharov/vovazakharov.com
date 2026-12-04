import type { WithId } from '@/kernel/shared/typings';

import type { Rect } from '../../camera/index.ts';

/** A node the page's own markup guarantees; its absence is a build bug. */
export function required<T>(node: T | null, what: string): T {
  if (node === null) throw new Error(`board page is missing ${what}`);
  return node;
}

export const byId = (id: string): HTMLElement =>
  required(document.querySelector<HTMLElement>(`#${id}`), `#${id}`);

/** A fresh item id, `<prefix>-<random>`, inside the db path grammar. */
export const newId = (prefix: string): string =>
  `${prefix}-${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`;

/** The item id on `target` or the nearest element above it that carries one. */
export function itemIdAt(target: EventTarget | null): string | undefined {
  if (!(target instanceof Element)) return undefined;
  return target.closest<HTMLElement | SVGElement>('[data-id]')?.dataset['id'];
}

/**
 * Whether `target` sits in a link an item's text renders, which a press
 * follows rather than dragging, selecting or editing the item it is on.
 */
export const onLink = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('a[href]') !== null;

/** An item and the rect its node is drawn at. */
export type Boxed = WithId & { rect: Rect };

/**
 * The ids of what a zone holds: every other item whose rect lies wholly inside
 * the zone's, so a zone inside a zone carries what its own box holds too.
 * Rects are the nodes' as drawn, since a sticky's height is its text's.
 */
export function membersOf(
  zone: Boxed,
  all: readonly Boxed[],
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
