import { z } from 'zod';

import type { Cell, Room } from '@/cube/entities/world';

/**
 * The rooms a player has seen, kept in the browser's IndexedDB: one record a
 * room under `[world, n, x, y]`, so a floor reads back as one key range and a
 * re-planted world, its seed another, starts blank. Rooms are held in memory
 * as they arrive and written behind; a browser that keeps nothing leaves the
 * map remembering for the page's life alone, which `remembers` says.
 */
export type Atlas = {
  /** Floor `n`'s seen rooms by `x/y`, asked for on the first call; empty until read. */
  floor: (n: number) => ReadonlySet<string>;
  remember: (rooms: readonly Room[]) => void;
  /** False once the browser has refused to keep the rooms, or never could. */
  remembers: () => boolean;
};

const DATABASE = 'cube-atlas';
const SEEN = 'seen';
/** Past this with no answer, the map remembers for the page alone. */
const ANSWER_MS = 2000;

const recordSchema = z.object({
  world: z.string(),
  n: z.number().int(),
  x: z.string().regex(/^\d+$/u),
  y: z.string().regex(/^\d+$/u),
});

type Seen = z.infer<typeof recordSchema>;

/** A room's key among its floor's, as `floor` lists them. */
const seenKey = ({ x, y }: Cell): string => `${String(x)}/${String(y)}`;

async function answer<Result>(request: IDBRequest<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.addEventListener('success', () => {
      resolve(request.result);
    });
    request.addEventListener('error', () => {
      reject(request.error ?? new Error('IndexedDB request failed'));
    });
  });
}

async function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener('complete', () => {
      resolve();
    });
    const refused = () => {
      reject(transaction.error ?? new Error('IndexedDB write aborted'));
    };
    transaction.addEventListener('error', refused);
    transaction.addEventListener('abort', refused);
  });
}

/** The database, or null where the browser keeps nothing or does not answer in time. */
async function openDatabase(): Promise<IDBDatabase | null> {
  let request: IDBOpenDBRequest;
  try {
    request = globalThis.indexedDB.open(DATABASE, 1);
  } catch {
    return null;
  }
  request.addEventListener('upgradeneeded', () => {
    request.result.createObjectStore(SEEN, {
      keyPath: ['world', 'n', 'x', 'y'],
    });
  });
  let late = false;
  const opened = answer(request).then(
    (database) => {
      // An open that answers after the map gave up on it is let go.
      if (late) database.close();
      return database;
    },
    () => null,
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      resolve(null);
    }, ANSWER_MS);
  });
  const database = await Promise.race([opened, timeout]);
  clearTimeout(timer);
  if (database === null) late = true;
  else {
    // A newer build asking to upgrade gets the database rather than waiting.
    database.addEventListener('versionchange', () => {
      database.close();
    });
  }
  return database;
}

/** The seen rooms of `world`, the planted seed they were seen under. */
export function openAtlas(world: string): Atlas {
  const floors = new Map<number, Set<string>>();
  const asked = new Set<number>();
  let remembers = true;
  const database = openDatabase();
  const refused = (): void => {
    remembers = false;
  };
  database
    .then((opened) => {
      if (opened === null) refused();
    })
    .catch(refused);

  const floorOf = (n: number): Set<string> => {
    const known = floors.get(n) ?? new Set<string>();
    floors.set(n, known);
    return known;
  };

  const read = async (n: number): Promise<void> => {
    const opened = await database;
    if (opened === null) return;
    const range = IDBKeyRange.bound([world, n], [world, n + 1], false, true);
    const store = opened.transaction(SEEN, 'readonly').objectStore(SEEN);
    const rows = z.array(recordSchema).parse(await answer(store.getAll(range)));
    const known = floorOf(n);
    for (const { x, y } of rows) known.add(`${x}/${y}`);
  };

  const write = async (rows: readonly Seen[]): Promise<void> => {
    const opened = await database;
    if (opened === null) return;
    const store = opened.transaction(SEEN, 'readwrite').objectStore(SEEN);
    for (const row of rows) store.put(row);
    await committed(store.transaction);
  };

  return {
    floor: (n) => {
      if (!asked.has(n)) {
        asked.add(n);
        read(n).catch(refused);
      }
      return floorOf(n);
    },
    remember: (rooms) => {
      const fresh = rooms.filter((room) => {
        const known = floorOf(room.n);
        const key = seenKey(room);
        if (known.has(key)) return false;
        known.add(key);
        return true;
      });
      if (fresh.length === 0 || !remembers) return;
      const rows = fresh.map(({ n, x, y }) => ({
        world,
        n,
        x: String(x),
        y: String(y),
      }));
      write(rows).catch(refused);
    },
    remembers: () => remembers,
  };
}
