import {
  type Drawing,
  type Sheet,
  STROKES,
} from '@/cube/shared/backend-protocol';
import { sheetKey } from '@/cube/entities/world';

/** What a drawing is kept under, before the key of its sheet. */
const KEPT_UNDER = 'cube.jotted/';

/** What is on a blank sheet, one value for all of them. */
export const UNDRAWN: Drawing = [];

/** What is drawn on each sheet, by `sheetKey`; a blank one is not among them. */
export type Drawn = ReadonlyMap<string, Drawing>;

/** The sheet that was out last, and the newest there was among the player's then, both by `sheetKey`. */
type Raised = { sheet: string; newest: string };

/** What the page has of the player's own sheets, past which ones they are. */
export type Jotted = { drawn: Drawn; raised: Raised | null };

export type Jottings = {
  /** All of it, the same value until any of it changes. */
  jotted: () => Jotted;
  /** Has `drawing` be what is on the sheet of key `sheet`. */
  draw: (sheet: string, drawing: Drawing) => void;
  /** Puts `sheet`, one of the player's `sheets`, on top of the others. */
  raise: (sheet: Sheet, sheets: readonly Sheet[]) => void;
  onChange: (hear: () => void) => () => void;
};

/** What a browser keeps text in, `localStorage` as it is or a test's. */
type Storing = Pick<
  Storage,
  'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'
>;

/** The drawing `text` was kept as, `UNDRAWN` where it cannot be read. */
function drawingIn(text: string): Drawing {
  let kept: unknown;
  try {
    kept = JSON.parse(text);
  } catch {
    // Not a drawing at all: the sheet is blank.
    return UNDRAWN;
  }
  return STROKES.safeParse(kept).data ?? UNDRAWN;
}

/** Every drawing kept in `storage`. */
function keptIn(storage: Storing): Drawn {
  const { length } = storage;
  const keys = Array.from({ length }, (_, i) => storage.key(i));
  return new Map(
    keys.flatMap((key): Array<[string, Drawing]> => {
      if (key?.startsWith(KEPT_UNDER) !== true) return [];
      const drawing = drawingIn(storage.getItem(key) ?? '');
      const sheet = key.slice(KEPT_UNDER.length);
      return drawing.length === 0 ? [] : [[sheet, drawing]];
    }),
  );
}

/**
 * What the player has drawn on their own sheets and which of those was out
 * last. The drawings stay in the browser's storage, which `storageOf` answers
 * with, until they are pinned; a browser that refuses it, by throwing or by
 * being full, has them until the page closes.
 */
export function openJottings(storageOf: () => Storing): Jottings {
  const listeners = new Set<() => void>();
  let all: Jotted | null = null;

  /** Has `act` done to the storage, if there is any to be had. */
  const stored = <Result>(
    act: (storage: Storing) => Result,
    refused: Result,
  ): Result => {
    try {
      return act(storageOf());
    } catch {
      return refused;
    }
  };

  const jotted = (): Jotted => {
    all ??= { drawn: stored(keptIn, new Map()), raised: null };
    return all;
  };

  const change = (next: Partial<Jotted>): void => {
    all = { ...jotted(), ...next };
    for (const hear of listeners) hear();
  };

  return {
    jotted,
    draw: (sheet, drawing) => {
      const drawn = new Map(jotted().drawn);
      const isBlank = drawing.length === 0;
      if (isBlank) drawn.delete(sheet);
      else drawn.set(sheet, drawing);
      stored((storage) => {
        const key = KEPT_UNDER + sheet;
        if (isBlank) storage.removeItem(key);
        else storage.setItem(key, JSON.stringify(drawing));
      }, undefined);
      change({ drawn });
    },
    raise: (sheet, sheets) => {
      const newest = sheetKey(sheets.at(-1) ?? sheet);
      change({ raised: { sheet: sheetKey(sheet), newest } });
    },
    onChange: (hear) => {
      listeners.add(hear);
      return () => {
        listeners.delete(hear);
      };
    },
  };
}
