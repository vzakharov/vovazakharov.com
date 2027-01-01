import type { PlacedItem } from '@/board/entities/item';

const layer = (item: PlacedItem): number => (item.kind === 'zone' ? 0 : 1);

/** Zones first, so everything else sits on top of the area it belongs to. */
export const layered = (items: readonly PlacedItem[]): PlacedItem[] =>
  items.toSorted((a, b) => layer(a) - layer(b));
