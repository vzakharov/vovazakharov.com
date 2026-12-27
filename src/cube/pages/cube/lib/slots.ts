import type { Matchbox } from '@/cube/shared/backend-protocol';

/** How many matchboxes have a key: the first of those with matches in them. */
export const SLOTS = 9;

/** The key that takes out the box `index` places after the first, null for one past the keys. */
export const slotKeyAt = (index: number): string | null =>
  index >= 0 && index < SLOTS ? String(index + 1) : null;

/**
 * The boxes the keys number, in the order they were found or refilled: those of
 * `boxes` with a match in them, and the one `out`, whose last may be burning.
 */
export const keyed = (
  boxes: readonly Matchbox[],
  out: string | null,
): Matchbox[] =>
  boxes.filter(({ room, matches }) => matches > 0 || room === out);

/** `boxes` as the inventory lays them out: the `keyed` ones, and apart from them the `empties`. */
export function laidOut(
  boxes: readonly Matchbox[],
  out: string | null,
): Record<'atHand' | 'empties', Matchbox[]> {
  const atHand = keyed(boxes, out);
  return { atHand, empties: boxes.filter((box) => !atHand.includes(box)) };
}

/** The key of the matchbox found in `room`, null where it has none. */
export const slotKeyOf = (
  boxes: readonly Matchbox[],
  room: string,
  out: string | null,
): string | null =>
  slotKeyAt(keyed(boxes, out).findIndex((box) => box.room === room));

/**
 * The box that takes the place of `used`, by their rooms: the next found after
 * it with a match in it, going round to the first; null where there is none.
 */
export function successorOf(
  boxes: readonly Matchbox[],
  used: string,
): string | null {
  const at = boxes.findIndex(({ room }) => room === used);
  const after = [...boxes.slice(at + 1), ...boxes.slice(0, Math.max(at, 0))];
  return after.find(({ matches }) => matches > 0)?.room ?? null;
}

/** How many matches there are in all of `boxes`. */
export const matchesIn = (boxes: readonly Matchbox[]): number =>
  boxes.reduce((sum, { matches }) => sum + matches, 0);

/**
 * How many matches are left in the box `out` in the hands, and how many in all
 * of `boxes`, that one included; null where the player has no such box.
 */
export function matchesLeft(
  boxes: readonly Matchbox[],
  out: string | null,
): { left: number; total: number } | null {
  const inHand = boxes.find(({ room }) => room === out);
  if (inHand === undefined) return null;
  return { left: inHand.matches, total: matchesIn(boxes) };
}
