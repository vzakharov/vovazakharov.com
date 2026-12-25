import type { Drawing } from '@/cube/shared/backend-protocol';

/** What is drawn on a sheet: `[]` for a blank one. */
export type WithDrawing = { drawing: Drawing };

/** The drawing `pinned` at a moment in the restroom of key `room`; null while the page has not got it yet. */
export type DrawingOf = (room: string, pinned: number) => Drawing | null;

/** How long to leave the world alone about a drawing it could not give, in ms. */
export const ASKED_AGAIN_AFTER = 10_000;

/**
 * The drawings on the restrooms' walls, each asked for by `drawnIn` the first
 * time it is looked for and kept from then on: one hung there never changes,
 * though another may hang in its place once whoever drew it is forgotten.
 * `drawnIn` answers null where the world cannot say now, and is asked again a
 * while later; it rejects of what must not be, which `onError` hears.
 */
export function openDrawings(
  drawnIn: (room: string) => Promise<Drawing | null>,
  onError: (error: Error) => void,
  now: () => number,
): DrawingOf {
  type Held = { pinned: number; drawing: Drawing | null; askAt: number };
  const held = new Map<string, Held>();
  return (room, pinned) => {
    const known = held.get(room);
    if (
      known?.pinned === pinned &&
      (known.drawing !== null || now() < known.askAt)
    )
      return known.drawing;
    const asked: Held = { pinned, drawing: null, askAt: Infinity };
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
