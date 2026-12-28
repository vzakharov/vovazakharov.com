import { asError } from '@/kernel/shared/lib/error-class';

import { jerked, type Twitch } from '../lib/twitch';
import type { Boards, Pictured } from './board-textures';
import {
  DRAWN_TO,
  paintSheet,
  type SheetLevels,
  type SheetPinned,
} from './pinned-sheet';
import { paintAhead } from './sheets-ahead';

/** A pinned sheet as it hangs at one instant: what it is, and what it is up to. */
export type SheetHanging = Pictured & {
  sheet: SheetPinned;
  twitch: Twitch;
};

/**
 * The boards of the sheets that hang at one instant, each with the picture it
 * shows then and an `id` that is no other picture's. The pictures of every
 * other sheet are let go of.
 */
export type Sheets = (hanging: readonly SheetHanging[]) => Boards[];

/** A sheet's pictures: as it was drawn, and each frame of its fits, null while that is being painted. */
type Kept = { still: SheetLevels; frames: Map<number, SheetLevels | null> };

const letGo = (levels: SheetLevels | null): void => {
  for (const level of levels ?? []) level.close();
};

/** The frames being painted, each until it is there or of no use any more. */
const underWay = new Set<Promise<void>>();

/** Resolves once every frame asked for so far is there to be shown. */
export const framesPainted = async (): Promise<void> => {
  await Promise.all(underWay);
};

/** Paints `sheet` as the one of `frames` numbered `frame`. */
async function paint(
  frames: Kept['frames'],
  frame: number,
  sheet: SheetPinned,
): Promise<void> {
  const levels = await paintAhead(sheet);
  // The fits may be of other frames by now, or the sheet out of view.
  if (frames.get(frame) === null) frames.set(frame, levels);
  else letGo(levels);
}

/** Has `frames` hold those of the fits `hanging` is up to, and no other. */
function keepFrames(
  frames: Kept['frames'],
  { id, sheet, twitch }: SheetHanging,
): void {
  for (const [frame, levels] of frames) {
    if (twitch.frames.includes(frame)) continue;
    letGo(levels);
    frames.delete(frame);
  }
  for (const frame of twitch.frames) {
    if (frames.has(frame)) continue;
    frames.set(frame, null);
    const drawing = jerked(id, sheet.drawing, frame);
    const painting = paint(frames, frame, { ...sheet, drawing })
      .catch((error: unknown) => {
        reportError(asError(error));
      })
      .finally(() => {
        underWay.delete(painting);
      });
    underWay.add(painting);
  }
}

/**
 * Makes a store of sheets' pictures, holding none yet. A sheet is painted as it
 * was drawn when it is first in view; the frames of its fits are painted ahead,
 * off the page's thread, and it hangs still until they are.
 */
export function openSheets(): Sheets {
  const sheets = new Map<string, Kept>();
  return (hanging) => {
    const ids = new Set(hanging.map(({ id }) => id));
    for (const [id, { still, frames }] of sheets) {
      if (ids.has(id)) continue;
      for (const levels of [still, ...frames.values()]) letGo(levels);
      frames.clear();
      sheets.delete(id);
    }
    return hanging.map((sheet) => {
      const { id, scenery, twitch } = sheet;
      const kept = sheets.get(id) ?? {
        still: paintSheet(sheet.sheet),
        frames: new Map<number, SheetLevels | null>(),
      };
      sheets.set(id, kept);
      keepFrames(kept.frames, sheet);
      const { shown } = twitch;
      const frame = shown === null ? null : (kept.frames.get(shown) ?? null);
      const levels = frame ?? kept.still;
      return {
        id: frame === null ? id : `${id}/${String(shown)}`,
        image: (level) => {
          const picture = levels[level];
          if (picture === undefined)
            throw new Error(`A sheet has no level ${level}`);
          return picture;
        },
        drawnTo: DRAWN_TO,
        scenery,
      };
    });
  };
}
