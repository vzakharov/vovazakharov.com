/**
 * The kept meadows in the browser's IndexedDB: one record per meadow, keyed
 * by its number. The database never deletes a store in an upgrade.
 */

import { answer, committed, openKept } from '@/scene/shared/lib/indexed-db';

import type { Kept } from '../model/kept-record';

/**
 * How the store's connection stands: `lost` once the browser closed it under
 * the page (WebKit does, after the app sits in the background), so a fresh
 * one would answer; `yielded` once a newer build asked to upgrade the
 * database, the connection closed so that build's open is never blocked.
 */
export type Connection = 'open' | 'lost' | 'yielded';

/** Where the meadows are kept, read raw: a record is parsed by `readKept`. */
export type Store = {
  numbers: () => Promise<number[]>;
  read: (number: number) => Promise<unknown>;
  write: (number: number, record: Kept) => Promise<void>;
  connection: () => Connection;
};

const DATABASE = 'mushrooms';
const MEADOWS = 'meadows';

/**
 * The store, or `undefined` when the browser keeps nothing (`openKept` says
 * when), so the game opens a fresh meadow rather than failing.
 */
export async function openStore(): Promise<Store | undefined> {
  const database = await openKept(DATABASE, (opened) => {
    if (!opened.objectStoreNames.contains(MEADOWS)) {
      opened.createObjectStore(MEADOWS);
    }
  });
  return database === undefined ? undefined : storeOver(database);
}

function storeOver(database: IDBDatabase): Store {
  let connection: Connection = 'open';
  // Fired only when the browser closes the connection, never on `close()`.
  database.addEventListener('close', () => {
    connection = 'lost';
  });
  database.addEventListener('versionchange', () => {
    connection = 'yielded';
    database.close();
  });
  const meadows = (mode: IDBTransactionMode) =>
    database.transaction(MEADOWS, mode).objectStore(MEADOWS);
  return {
    connection: () => connection,
    async numbers() {
      const keys = await answer(meadows('readonly').getAllKeys());
      return keys.filter((key) => typeof key === 'number');
    },
    async read(number) {
      return answer<unknown>(meadows('readonly').get(number));
    },
    async write(number, record) {
      const store = meadows('readwrite');
      store.put(record, number);
      await committed(store.transaction);
    },
  };
}
