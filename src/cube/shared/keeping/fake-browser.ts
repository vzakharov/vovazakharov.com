import 'fake-indexeddb/auto';

import { IDBFactory } from 'fake-indexeddb';

import { answer, openKept } from '@/scene/shared/lib/indexed-db';

import { type Keeping, openKeeping } from './keeping';
import type { Seen } from './sections';

/** Players' public IDs. */
export const ANNA = 'a'.repeat(43);
export const BORIS = 'b'.repeat(43);

const FAKE_WORLD = 'the-seed';

/** Having seen the room `x` along floor 5. */
export const room = (x: number): Seen => ({
  world: FAKE_WORLD,
  n: 5,
  x: String(x),
  y: '0',
  what: 'room',
});

/** `localStorage` holding `entries`. */
function storageOf(entries: Record<string, string>) {
  const held = new Map(Object.entries(entries));
  return {
    held,
    getItem: (key: string) => held.get(key) ?? null,
    removeItem: (key: string) => held.delete(key),
  };
}

/** A browser nobody has been in, its `localStorage` holding `entries`. */
export function freshBrowser(entries: Record<string, string> = {}) {
  const storage = storageOf(entries);
  Object.assign(globalThis, {
    indexedDB: new IDBFactory(),
    localStorage: storage,
  });
  return storage;
}

/** A page opened by `owner`, or by nobody, on the browser as it stands. */
export async function pageOf(owner: string | null): Promise<Keeping> {
  const page = openKeeping((error) => {
    throw error;
  });
  await page.belongTo(owner);
  return page;
}

/** The rooms on floor 5 the page's player has seen, by how far along they are. */
export async function roomsOf(page: Keeping): Promise<number[]> {
  const rows = await page.floor(FAKE_WORLD, 5);
  return rows.map(({ x }) => Number(x)).toSorted((a, b) => a - b);
}

/** Leaves the map an earlier build kept, `rows`, in the browser. */
export async function keptBefore(rows: readonly object[]): Promise<void> {
  const old = await openKept('cube-map', (opened) => {
    opened.createObjectStore('seen', {
      keyPath: ['world', 'n', 'x', 'y', 'what'],
    });
  });
  if (old === undefined) throw new Error('No old database opened');
  const store = old.transaction('seen', 'readwrite').objectStore('seen');
  await Promise.all(rows.map(async (row) => answer(store.put(row))));
  old.close();
}
