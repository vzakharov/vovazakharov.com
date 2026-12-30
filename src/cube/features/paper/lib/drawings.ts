import type { Drawing } from '@/cube/shared/backend-protocol';
import {
  drawnWhen,
  type Pinned,
  type PinnedThere,
} from '@/cube/entities/ledger';

/** What is drawn on a sheet: `[]` for a blank one. */
export type WithDrawing = { drawing: Drawing };

/** What is drawn on a sheet in a restroom, and which of all that ever hung that is. */
export type DrawnThere = PinnedThere & WithDrawing;

/** What is drawn on the sheet `pinned` in the restroom of key `room`; null while the page has not got it yet. */
export type DrawingOf = (room: string, pinned: Pinned) => Drawing | null;

export type WithDrawingOf = { drawingOf: DrawingOf };

/**
 * What this page's player has just pinned and no wall shows yet, by the key of
 * its restroom: theirs is on the page already, and hangs with no word from the
 * world of what it is.
 */
export type WithHung = { hung: Map<string, Drawing> };

/** How long to leave the world alone about a drawing it could not give, in ms. */
export const ASKED_AGAIN_AFTER = 10_000;

/**
 * The drawings on the restrooms' walls, each found in `hung` or asked for by
 * `drawnIn` the first time it is looked for and kept until it is redrawn, or
 * another hangs in its place; what is in `hung` by then is dropped. `drawnIn`
 * answers null where the world cannot say now, and is asked again a while
 * later; it rejects of what must not be, which `onError` hears.
 */
export function openDrawings(
  drawnIn: (room: string) => Promise<Drawing | null>,
  onError: (error: Error) => void,
  now: () => number,
  { hung }: Partial<WithHung> = {},
): DrawingOf {
  type Held = { when: number; drawing: Drawing | null; askAt: number };
  const held = new Map<string, Held>();
  return (room, pinned) => {
    const known = held.get(room);
    const when = drawnWhen(pinned);
    const isSame = known?.when === when;
    if (isSame && known.drawing !== null) return known.drawing;
    const own = hung?.get(room);
    // One that hung there at another moment is not what hangs there now.
    const isOwn = own !== known?.drawing && pinned.redrawn === undefined;
    if (own !== undefined && isOwn) {
      held.set(room, { when, drawing: own, askAt: Infinity });
      return own;
    }
    hung?.delete(room);
    if (isSame && now() < known.askAt) return null;
    const asked: Held = { when, drawing: null, askAt: Infinity };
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
