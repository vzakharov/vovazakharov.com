import { z } from 'zod';

import { answer, committed, openKept } from '@/scene/shared/lib/indexed-db';

import {
  type Kept,
  NOTHING_KEPT,
  seenSchema,
  SWITCHES,
  type SwitchName,
} from './sections';

/** Where a browser kept its one map, whoever walked it. */
const OLD_DATABASE = 'cube-map';
const OLD_STORE = 'seen';

/** Where a browser kept each switch in `localStorage`, and the words for its sides. */
const OLD_SWITCHES: Record<
  SwitchName,
  { key: string; on: string; off: string }
> = {
  map: { key: 'cube.map', on: 'on', off: 'off' },
  run: { key: 'cube.runsUnheld', on: 'run', off: 'walk' },
};

/**
 * Hands `take` the map a browser kept before it filed anything by player, then
 * lets the old one go; a failure on the way leaves it for the next visit. The
 * store is emptied before its database is deleted, since a page of an older
 * build still open can put the deletion off.
 */
async function mapBefore(take: (kept: Kept) => Promise<void>): Promise<void> {
  const known = await indexedDB.databases();
  if (!known.some(({ name }) => name === OLD_DATABASE)) return;
  const database = await openKept(OLD_DATABASE, (opened) => {
    opened.createObjectStore(OLD_STORE);
  });
  if (database === undefined) return;
  const reading = database.transaction(OLD_STORE, 'readonly');
  const rows = z
    .array(seenSchema)
    .parse(await answer(reading.objectStore(OLD_STORE).getAll()));
  await take({ ...NOTHING_KEPT, seen: rows });
  const emptying = database.transaction(OLD_STORE, 'readwrite');
  emptying.objectStore(OLD_STORE).clear();
  await committed(emptying);
  database.close();
  indexedDB.deleteDatabase(OLD_DATABASE);
}

/**
 * Hands `take` the switches kept the old way, dated so that any set since
 * wins over them, then removes them.
 */
async function switchesBefore(
  take: (kept: Kept) => Promise<void>,
): Promise<void> {
  const old = [];
  for (const name of SWITCHES) {
    const { key, on, off } = OLD_SWITCHES[name];
    const word = localStorage.getItem(key);
    if (word === on || word === off) old.push({ name, on: word === on, at: 0 });
  }
  if (old.length === 0) return;
  await take({ ...NOTHING_KEPT, switches: old });
  for (const { key } of Object.values(OLD_SWITCHES)) {
    localStorage.removeItem(key);
  }
}

/** Hands `take` all a browser kept before it filed anything by player, once. */
export async function takeBefore(
  take: (kept: Kept) => Promise<void>,
): Promise<void> {
  await switchesBefore(take);
  await mapBefore(take);
}
