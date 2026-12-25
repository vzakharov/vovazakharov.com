import {
  type Drawing,
  type Sheet,
  STROKES,
} from '@/cube/shared/backend-protocol';
import { sheetKey } from '@/cube/entities/world';

/** What every drawing is kept under, before whose it is and the key of its sheet. */
const KEPT_UNDER = 'cube.jotted/';

/** What the drawings of public ID `player` are kept under, before the key of each one's sheet. */
const keptOf = (player: string): string => `${KEPT_UNDER}${player}/`;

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
  /** Has every drawing of public ID `player` gone from the browser. */
  forget: (player: string) => void;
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

/** The keys in `storage` that start with `prefix`. */
function keysUnder(storage: Storing, prefix: string): string[] {
  const { length } = storage;
  return Array.from({ length }, (_, i) => storage.key(i)).filter(
    (key): key is string => key?.startsWith(prefix) === true,
  );
}

/** Every drawing kept in `storage`, whoever drew it: no two players have the same sheet. */
function keptIn(storage: Storing): Drawn {
  return new Map(
    keysUnder(storage, KEPT_UNDER).flatMap((key): Array<[string, Drawing]> => {
      const drawing = drawingIn(storage.getItem(key) ?? '');
      const sheet = key.slice(key.indexOf('/', KEPT_UNDER.length) + 1);
      return drawing.length === 0 ? [] : [[sheet, drawing]];
    }),
  );
}

/**
 * What the player has drawn on their own sheets and which of those was out
 * last. The drawings stay in the browser's storage, which `storageOf` answers
 * with, filed under whoever `playerOf` says is playing, until they are pinned;
 * a browser that refuses it, by throwing or by being full, has them until the
 * page closes, and so it is with nobody signed in.
 */
export function openJottings(
  storageOf: () => Storing,
  playerOf: () => string | null,
): Jottings {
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

  /** What a page that opens now has. */
  const opened = (): Jotted => ({
    drawn: stored(keptIn, new Map()),
    raised: null,
  });

  const jotted = (): Jotted => {
    all ??= opened();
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
      const player = playerOf();
      stored((storage) => {
        if (player === null) return;
        const key = keptOf(player) + sheet;
        if (isBlank) storage.removeItem(key);
        else storage.setItem(key, JSON.stringify(drawing));
      }, undefined);
      change({ drawn });
    },
    raise: (sheet, sheets) => {
      const newest = sheetKey(sheets.at(-1) ?? sheet);
      change({ raised: { sheet: sheetKey(sheet), newest } });
    },
    forget: (player) => {
      stored((storage) => {
        for (const key of keysUnder(storage, keptOf(player)))
          storage.removeItem(key);
      }, undefined);
      change(opened());
    },
    onChange: (hear) => {
      listeners.add(hear);
      return () => {
        listeners.delete(hear);
      };
    },
  };
}
