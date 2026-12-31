import { pick } from '@/kernel/shared/lib/collections';
import { asError } from '@/kernel/shared/lib/error-class';
import type { WithId } from '@/kernel/shared/typings';

import type { Drawing } from '@/cube/shared/backend-protocol';

import type { Boards, Pictured } from '../../mesh';
import { jerked, type Twitch } from '../lib/twitch';
import {
  DRAWN_TO,
  type SheetLevels,
  type SheetPinned,
  type WithSheetOf,
} from './pinned-sheet';
import { paintAhead } from './sheets-ahead';

/**
 * A pinned sheet, by an id that is no other's, and what is on it in a frame of
 * its own: its lines jerked where it does not say. The frames it may hang in at
 * once are painted `ahead` of that, while it is only soon to be seen.
 */
export type SheetUp = WithId & {
  sheet: SheetPinned;
  inFrame?: (frame: number) => Drawing;
  ahead?: Twitch['frames'];
};

/** A pinned sheet as it hangs at one instant: what it is, and what it is up to. */
export type SheetHanging = Pictured & SheetUp & { twitch: Twitch };

/** A sheet's board, and the restroom it hangs in. */
type SheetBoards = Boards & WithSheetOf;

/**
 * The boards of the sheets `hanging` at one instant that are painted by then,
 * each with the picture it shows and an `id` that is no other picture's. Those
 * `soon` to be seen are painted meanwhile; the pictures of every other sheet
 * are let go of.
 */
export type Sheets = (
  hanging: readonly SheetHanging[],
  soon?: readonly SheetUp[],
) => SheetBoards[];

/** A sheet's pictures by the frame it twitches in, null for it as it was drawn; each null itself while it is being painted. */
type Pictures = Map<number | null, SheetLevels | null>;

const letGo = (levels: SheetLevels | null): void => {
  for (const level of levels ?? []) level.close();
};

/** The pictures being painted, each until it is there or of no use any more. */
const underWay = new Set<Promise<void>>();

/** Resolves once every picture asked for so far is there to be shown. */
export const sheetsPainted = async (): Promise<void> => {
  await Promise.all(underWay);
};

/**
 * Makes a store of sheets' pictures, holding none yet. All are painted by
 * `painted`, off the page's thread and in the order they are asked for, each
 * sheet's as it was drawn before the frames it twitches in: until the first is
 * there it does not hang, and until a frame is, it hangs still.
 */
export function openSheets(painted = paintAhead): Sheets {
  const sheets = new Map<string, Pictures>();

  const paint = async (
    pictures: Pictures,
    frame: number | null,
    { id, sheet, inFrame = (nth) => jerked(id, sheet.drawing, nth) }: SheetUp,
  ): Promise<void> => {
    const drawing = frame === null ? sheet.drawing : inFrame(frame);
    const levels = await painted({ ...sheet, drawing });
    // It may twitch in other frames by now, or be out of view.
    if (pictures.get(frame) === null) pictures.set(frame, levels);
    else letGo(levels);
  };

  /**
   * The pictures kept of `up`, it as it was drawn and those of `frames`: the
   * missing are asked for, and all others let go of.
   */
  const kept = (up: SheetUp, frames: Twitch['frames']): Pictures => {
    const pictures =
      sheets.get(up.id) ?? new Map<number | null, SheetLevels | null>();
    sheets.set(up.id, pictures);
    const wanted = [null, ...frames];
    for (const [frame, levels] of pictures) {
      if (wanted.includes(frame)) continue;
      letGo(levels);
      pictures.delete(frame);
    }
    for (const frame of wanted) {
      if (pictures.has(frame)) continue;
      pictures.set(frame, null);
      const painting = paint(pictures, frame, up)
        .catch((error: unknown) => {
          reportError(asError(error));
        })
        .finally(() => {
          underWay.delete(painting);
        });
      underWay.add(painting);
    }
    return pictures;
  };

  return (hanging, soon = []) => {
    const ids = new Set([...hanging, ...soon].map(({ id }) => id));
    for (const [id, pictures] of sheets) {
      if (ids.has(id)) continue;
      for (const levels of pictures.values()) letGo(levels);
      pictures.clear();
      sheets.delete(id);
    }
    const seen = new Set(hanging.map(({ id }) => id));
    const boards = hanging.flatMap((up): SheetBoards[] => {
      const { id, scenery, sheet, twitch } = up;
      const { frames, shown } = twitch;
      const pictures = kept(up, frames);
      const still = pictures.get(null) ?? null;
      const frame = shown === null ? null : (pictures.get(shown) ?? null);
      const levels = frame ?? still;
      if (levels === null) return [];
      return [
        {
          id: frame === null ? id : `${id}/${String(shown)}`,
          image: (level) => {
            const picture = levels[level];
            if (picture === undefined)
              throw new Error(`A sheet has no level ${level}`);
            return picture;
          },
          drawnTo: DRAWN_TO,
          scenery,
          ...pick(sheet, 'sheetOf'),
        },
      ];
    });
    for (const up of soon) if (!seen.has(up.id)) kept(up, up.ahead ?? []);
    return boards;
  };
}
