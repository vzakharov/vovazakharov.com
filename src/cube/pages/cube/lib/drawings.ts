import type { Drawing } from '@/cube/shared/backend-protocol';

/** What is drawn on a sheet: `[]` for a blank one. */
export type WithDrawing = { drawing: Drawing };

/** The drawing `pinned` at a moment in the restroom of key `room`; null while the page has not got it yet. */
export type DrawingOf = (room: string, pinned: number) => Drawing | null;

/**
 * What this page's player has just pinned, by the key of its restroom: theirs
 * is on the page already, and hangs with no word from the world of what it is.
 */
export type WithHung = { hung: Map<string, Drawing> };

/** How long to leave the world alone about a drawing it could not give, in ms. */
export const ASKED_AGAIN_AFTER = 10_000;

/**
 * The drawings on the restrooms' walls, each taken out of `hung` or asked for
 * by `drawnIn` the first time it is looked for and kept from then on: one hung
 * there never changes, though another may hang in its place once whoever drew it
 * is forgotten. `drawnIn` answers null where the world cannot say now, and is
 * asked again a while later; it rejects of what must not be, which `onError`
 * hears.
 */
export function openDrawings(
  drawnIn: (room: string) => Promise<Drawing | null>,
  onError: (error: Error) => void,
  now: () => number,
  { hung }: Partial<WithHung> = {},
): DrawingOf {
  type Held = { pinned: number; drawing: Drawing | null; askAt: number };
  const held = new Map<string, Held>();
  return (room, pinned) => {
    const known = held.get(room);
    const isSame = known?.pinned === pinned;
    if (isSame && known.drawing !== null) return known.drawing;
    const own = hung?.get(room);
    if (own !== undefined) {
      hung?.delete(room);
      held.set(room, { pinned, drawing: own, askAt: Infinity });
      return own;
    }
    if (isSame && now() < known.askAt) return null;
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
