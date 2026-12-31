import { takeBefore } from './before';
import {
  dropFrom,
  joinNobodys,
  mergeInto,
  openDatabase,
  type Owner,
  putInto,
  readAll,
  readFloor,
  UNOWNED,
} from './database';
import {
  EMPTY_KEPT,
  type Kept,
  newTo,
  type Seen,
  type Settings,
  type SwitchName,
} from './sections';

/**
 * What befell the page's things: the page `wrote` some; more `joined` them,
 * read from the browser, from Drive or from a signed-out walk; or their player
 * `left`, and the page shows somebody else's.
 */
type KeepingEvent = 'wrote' | 'joined' | 'left';

/**
 * What the page's player keeps, held in this browser: signed in, filed under
 * their public ID, signed out, under nobody's. Until `belongTo` first says
 * whose the page is, reads and writes wait.
 */
export type Keeping = {
  /**
   * Makes the page `owner`'s, or nobody's. What was walked signed out on this
   * browser joins whoever signs in next; settles once it has.
   */
  belongTo: (owner: Owner | null) => Promise<void>;
  /** Whether the browser keeps anything past the page. */
  keeps: () => Promise<boolean>;
  /** The page's player's map of floor `n` in `world`. */
  floor: (world: string, n: number) => Promise<Seen[]>;
  /** All the page's player's map, every world's. */
  map: () => Promise<Seen[]>;
  /** Keeps `seen` as the page's player's. */
  see: (seen: readonly Seen[]) => Promise<void>;
  /** The switch `name` as last set, or null where it is at its default, or none is read yet. */
  isOn: (name: SwitchName) => boolean | null;
  /** Sets the switch `name`, or puts it back to its default given null, which is kept and dated like any setting: with nothing kept, an older one in the player's Drive would come back. */
  set: (name: SwitchName, on: boolean | null) => void;
  /**
   * Whether the voice of `player`, by the name on their badge, is on.
   * Everybody's is but those the page's player has turned off; nobody's is
   * while the switch `voices` is off, or before the browser has said whose
   * those are.
   */
  hears: (player: string) => boolean;
  /** Turns the voice of `player` on or off. */
  hear: (player: string, on: boolean) => void;
  /** Everything this browser keeps of `owner`, null where it keeps nothing. */
  all: (owner: Owner) => Promise<Kept | null>;
  /** Has the page show what `mergeKept` brought this browser of `owner`'s: their map read anew, and `settings`. */
  gain: (owner: Owner, settings: Settings) => void;
  /** Drops `kept` of `owner`'s from this browser, but what was set again since. */
  drop: (owner: Owner, kept: Kept) => Promise<void>;
  /** Keeps nothing the page does from here on: its player has left it. */
  finish: () => void;
  subscribe: (told: (event: KeepingEvent) => void) => () => void;
};

/** `onError` hears of anything the browser would not keep; the page goes on without it. */
export function openKeeping(onError: (error: unknown) => void): Keeping {
  /** Whose the page is; null until `belongTo` has said. */
  let whose: Owner | null = null;
  let finished = false;
  const opening = Promise.withResolvers<IDBDatabase | undefined>();
  const switches = new Map<SwitchName, Kept['switches'][number]>();
  const voices = new Map<string, Kept['voices'][number]>();
  /** Whether the browser has said whose voices the page's player has off, or has failed to. */
  let isRead = false;
  const listeners = new Set<(event: KeepingEvent) => void>();
  const tell = (event: KeepingEvent): void => {
    for (const listener of listeners) listener(event);
  };

  /** Shows the page `settings`, but where it has set them later. */
  const show = (settings: Settings): void => {
    const gained = newTo(
      {
        ...EMPTY_KEPT,
        switches: [...switches.values()],
        voices: [...voices.values()],
      },
      { ...EMPTY_KEPT, ...settings },
    );
    for (const row of gained.switches) switches.set(row.name, row);
    for (const row of gained.voices) voices.set(row.player, row);
  };

  /** Reads `owner`'s settings in, and has the page read their map anew. */
  const reread = async (
    database: IDBDatabase | undefined,
    owner: Owner,
  ): Promise<void> => {
    const kept = database && (await readAll(database, owner));
    if (whose !== owner) return;
    if (kept !== undefined) show(kept);
    tell('joined');
  };

  /** Opens the database, what the browser kept before it becoming `owner`'s. */
  const opened = async (owner: Owner): Promise<IDBDatabase | undefined> => {
    const database = await openDatabase();
    if (database === undefined) return undefined;
    await takeBefore(async (kept) => {
      await mergeInto(database, owner, kept);
    }).catch(onError);
    return database;
  };

  /** Keeps `kept` as the page's player's. */
  const write = async (kept: Kept): Promise<void> => {
    if (finished) return;
    const asked = whose;
    const database = await opening.promise;
    if (database === undefined) return;
    // Written signed out, it belongs to whoever has signed in meanwhile.
    const owner = asked === null || asked === UNOWNED ? whose : asked;
    if (owner === null) return;
    await putInto(database, owner, kept);
    if (owner === whose) tell('wrote');
  };

  return {
    belongTo: async (next) => {
      const owner = next ?? UNOWNED;
      const before = whose;
      if (before === owner) return;
      whose = owner;
      isRead = false;
      if (before === null) {
        opened(owner).then(opening.resolve, opening.reject);
      } else if (before !== UNOWNED) {
        switches.clear();
        voices.clear();
        tell('left');
      }
      try {
        const database = await opening.promise;
        if (before === UNOWNED && database !== undefined) {
          await joinNobodys(database, owner);
        }
        await reread(database, owner);
      } finally {
        if (whose === owner) isRead = true;
      }
    },
    keeps: async () => (await opening.promise) !== undefined,
    floor: async (world, n) => {
      const database = await opening.promise;
      if (database === undefined || whose === null) return [];
      return readFloor(database, whose, world, n);
    },
    map: async () => {
      const database = await opening.promise;
      if (database === undefined || whose === null) return [];
      return (await readAll(database, whose)).seen;
    },
    see: async (seen) => write({ ...EMPTY_KEPT, seen: [...seen] }),
    isOn: (name) => switches.get(name)?.on ?? null,
    set: (name, on) => {
      const row = { name, on, at: Date.now() };
      switches.set(name, row);
      write({ ...EMPTY_KEPT, switches: [row] }).catch(onError);
    },
    hears: (player) =>
      isRead &&
      switches.get('voices')?.on !== false &&
      voices.get(player)?.on !== false,
    hear: (player, on) => {
      const row = { player, on, at: Date.now() };
      voices.set(player, row);
      write({ ...EMPTY_KEPT, voices: [row] }).catch(onError);
    },
    all: async (owner) => {
      const database = await opening.promise;
      return database === undefined ? null : readAll(database, owner);
    },
    gain: (owner, gained) => {
      if (owner !== whose) return;
      show(gained);
      tell('joined');
    },
    drop: async (owner, kept) => {
      const database = await opening.promise;
      if (database !== undefined) await dropFrom(database, owner, kept);
    },
    finish: () => {
      finished = true;
    },
    subscribe: (told) => {
      listeners.add(told);
      return () => {
        listeners.delete(told);
      };
    },
  };
}

/** The page's one keeping. */
export const keeping = openKeeping((error) => {
  reportError(error);
});
