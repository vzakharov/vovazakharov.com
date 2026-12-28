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
import { type Kept, newTo, type Seen, type SwitchName } from './sections';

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
  /** Everything this browser keeps of `owner`, null where it keeps nothing. */
  all: (owner: Owner) => Promise<Kept | null>;
  /** Has the page show what `mergeKept` brought this browser of `owner`'s: their map read anew, and `switches`. */
  gain: (owner: Owner, switches: Kept['switches']) => void;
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
  const listeners = new Set<(event: KeepingEvent) => void>();
  const tell = (event: KeepingEvent): void => {
    for (const listener of listeners) listener(event);
  };

  /** Shows the page the switches `kept`, but where it has set them later. */
  const show = (kept: Kept['switches']): void => {
    const shown = { seen: [], switches: [...switches.values()] };
    for (const row of newTo(shown, { seen: [], switches: kept }).switches)
      switches.set(row.name, row);
  };

  /** Reads `owner`'s switches in, and has the page read their map anew. */
  const reread = async (
    database: IDBDatabase | undefined,
    owner: Owner,
  ): Promise<void> => {
    const kept = database && (await readAll(database, owner));
    if (whose !== owner) return;
    if (kept !== undefined) show(kept.switches);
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
      if (before === null) {
        opened(owner).then(opening.resolve, opening.reject);
      } else if (before !== UNOWNED) {
        switches.clear();
        tell('left');
      }
      const database = await opening.promise;
      if (before === UNOWNED && database !== undefined) {
        await joinNobodys(database, owner);
      }
      await reread(database, owner);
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
    see: async (seen) => write({ seen: [...seen], switches: [] }),
    isOn: (name) => switches.get(name)?.on ?? null,
    set: (name, on) => {
      const row = { name, on, at: Date.now() };
      switches.set(name, row);
      write({ seen: [], switches: [row] }).catch(onError);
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
