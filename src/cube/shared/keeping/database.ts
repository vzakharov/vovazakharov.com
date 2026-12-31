import { z } from 'zod';

import { answer, committed, openKept } from '@/scene/shared/lib/indexed-db';

import {
  isEmpty,
  type Kept,
  keptCopySchema,
  keyOfRow,
  lessSet,
  newTo,
  SECTION_KEYS,
} from './sections';

const DATABASE = 'cube-kept';

/** Whose a row is: a player's public ID, or nobody's, walked signed out. */
export type Owner = string;

/** Whose the rows are that a signed-out page keeps. */
export const UNOWNED = '';

const STORES = Object.keys(SECTION_KEYS);

/**
 * The browser's copy of what players keep, a store a section, every row filed
 * under its owner first; undefined where the browser keeps nothing.
 */
export async function openDatabase(): Promise<IDBDatabase | undefined> {
  const database = await openKept(
    DATABASE,
    (opened) => {
      for (const [name, key] of Object.entries(SECTION_KEYS)) {
        if (!opened.objectStoreNames.contains(name))
          opened.createObjectStore(name, { keyPath: ['owner', ...key] });
      }
    },
    // A section more is a version up, by which a browser that has the rest gains it.
    STORES.length,
  );
  // A newer build asking to upgrade gets the database rather than waiting.
  database?.addEventListener('versionchange', () => {
    database.close();
  });
  return database;
}

/** Everything under `start`, the leading fields of a key: an array sorts after any text or number. */
const keysUnder = (start: IDBValidKey[]): IDBKeyRange =>
  IDBKeyRange.bound(start, [...start, []]);

/** The rows of `store` in `range`, their owner left out. */
async function rowsIn(
  store: IDBObjectStore,
  range: IDBKeyRange,
): Promise<object[]> {
  const rows = z
    .array(z.looseObject({}))
    .parse(await answer(store.getAll(range)));
  return rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).filter(([field]) => field !== 'owner'),
    ),
  );
}

/** What `transaction` finds kept of `owner`. */
async function heldOf(
  transaction: IDBTransaction,
  owner: Owner,
): Promise<Kept> {
  const range = keysUnder([owner]);
  const sections = await Promise.all(
    STORES.map(async (name) => [
      name,
      await rowsIn(transaction.objectStore(name), range),
    ]),
  );
  return keptCopySchema.parse(Object.fromEntries(sections));
}

/** Everything `database` keeps of `owner`. */
export const readAll = async (
  database: IDBDatabase,
  owner: Owner,
): Promise<Kept> => heldOf(database.transaction(STORES, 'readonly'), owner);

/** What `database` keeps of `owner`'s map of floor `n` in `world`. */
export async function readFloor(
  database: IDBDatabase,
  owner: Owner,
  world: string,
  n: number,
): Promise<Kept['seen']> {
  const store = database.transaction('seen', 'readonly').objectStore('seen');
  return keptCopySchema.parse({
    seen: await rowsIn(store, keysUnder([owner, world, n])),
  }).seen;
}

function putIn(transaction: IDBTransaction, owner: Owner, kept: Kept): void {
  for (const [name, rows] of Object.entries(kept)) {
    const store = transaction.objectStore(name);
    for (const row of rows) store.put({ owner, ...row });
  }
}

function deleteIn(transaction: IDBTransaction, owner: Owner, kept: Kept): void {
  const { seen, switches, voices } = SECTION_KEYS;
  const keys = {
    seen: kept.seen.map((row) => keyOfRow(row, seen)),
    switches: kept.switches.map((row) => keyOfRow(row, switches)),
    voices: kept.voices.map((row) => keyOfRow(row, voices)),
  } satisfies Record<keyof Kept, unknown>;
  for (const [name, gone] of Object.entries(keys)) {
    const store = transaction.objectStore(name);
    for (const key of gone) store.delete([owner, ...key]);
  }
}

/** Keeps `kept` as `owner`'s in `database`, over what it had of the same. */
export async function putInto(
  database: IDBDatabase,
  owner: Owner,
  kept: Kept,
): Promise<void> {
  const transaction = database.transaction(STORES, 'readwrite');
  putIn(transaction, owner, kept);
  await committed(transaction);
}

/** What a browser `held` of a player, and what it `gained` from another copy of theirs. */
type Merged = { held: Kept; gained: Kept };

/** Merges `kept` into what `database` has of `owner`. */
export async function mergeInto(
  database: IDBDatabase,
  owner: Owner,
  kept: Kept,
): Promise<Merged> {
  const transaction = database.transaction(STORES, 'readwrite');
  const held = await heldOf(transaction, owner);
  const gained = newTo(held, kept);
  if (!isEmpty(gained)) {
    putIn(transaction, owner, gained);
    await committed(transaction);
  }
  return { held, gained };
}

/**
 * Merges `kept` into what this browser has of `owner`, null where it keeps
 * nothing. Any thread may, telling the page by its `gain`, but only once the
 * page's `keeps` has settled: until then what older builds kept may be missing.
 */
export async function mergeKept(
  owner: Owner,
  kept: Kept,
): Promise<Merged | null> {
  const database = await openDatabase();
  if (database === undefined) return null;
  try {
    return await mergeInto(database, owner, kept);
  } finally {
    database.close();
  }
}

/** Makes everything `database` keeps of nobody `owner`'s, merged with theirs. */
export async function joinNobodys(
  database: IDBDatabase,
  owner: Owner,
): Promise<void> {
  const transaction = database.transaction(STORES, 'readwrite');
  const [nobodys, theirs] = await Promise.all([
    heldOf(transaction, UNOWNED),
    heldOf(transaction, owner),
  ]);
  if (isEmpty(nobodys)) return;
  putIn(transaction, owner, newTo(theirs, nobodys));
  deleteIn(transaction, UNOWNED, nobodys);
  await committed(transaction);
}

/** Drops from `database` what `kept` has of `owner`, but what was set again since. */
export async function dropFrom(
  database: IDBDatabase,
  owner: Owner,
  kept: Kept,
): Promise<void> {
  const transaction = database.transaction(STORES, 'readwrite');
  const since = newTo(kept, await heldOf(transaction, owner));
  deleteIn(transaction, owner, lessSet(kept, since));
  await committed(transaction);
}
