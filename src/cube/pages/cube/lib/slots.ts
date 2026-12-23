import type { Matchbox } from '@/cube/shared/backend-protocol';

/** How many matchboxes have a key: the first a player found, each its number's. */
export const SLOTS = 9;

/** The key that takes out the box `index` places after the first, null for one past the keys. */
export const slotKeyAt = (index: number): string | null =>
  index >= 0 && index < SLOTS ? String(index + 1) : null;

/** The key of the matchbox found in `room`, null where `boxes` has it past the keys or not at all. */
export const slotKeyOf = (
  boxes: readonly Matchbox[],
  room: string,
): string | null => slotKeyAt(boxes.findIndex((box) => box.room === room));
