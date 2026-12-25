import type { Drawing } from '@/cube/shared/backend-protocol';

/** The drawing hung in the restroom of key `room`; null while the page has not got it yet. */
export type DrawingOf = (room: string) => Drawing | null;

/** How long to leave the world alone about a drawing it could not give, in ms. */
export const ASKED_AGAIN_AFTER = 10_000;

/**
 * The drawings on the restrooms' walls, each asked for by `drawnIn` the first
 * time it is looked for and kept from then on: one hung there never changes.
 * `drawnIn` answers null where the world cannot say now, and is asked again a
 * while later; it rejects of what must not be, which `onError` hears.
 */
export function openDrawings(
  drawnIn: (room: string) => Promise<Drawing | null>,
  onError: (error: Error) => void,
  now: () => number,
): DrawingOf {
  const held = new Map<string, { drawing: Drawing | null; askAt: number }>();
  return (room) => {
    const known = held.get(room);
    if (known !== undefined && (known.drawing !== null || now() < known.askAt))
      return known.drawing;
    const asked = { drawing: known?.drawing ?? null, askAt: Infinity };
    held.set(room, asked);
    drawnIn(room)
      .then((drawing) => {
        asked.drawing = drawing;
        asked.askAt = now() + ASKED_AGAIN_AFTER;
      })
      .catch(onError);
    return null;
  };
}
