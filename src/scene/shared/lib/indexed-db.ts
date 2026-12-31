/** Past this with no answer (a blocked open, a browser that never answers), a game plays unkept. */
const ANSWER_MS = 2000;

/** What `request` yields, or the browser's refusal of it. */
export async function answer<Result>(
  request: IDBRequest<Result>,
): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.addEventListener('success', () => {
      resolve(request.result);
    });
    request.addEventListener('error', () => {
      reject(request.error ?? new Error('IndexedDB request failed'));
    });
  });
}

/** Settles once the write is committed, or rejects when the browser refuses it. */
export async function committed(transaction: IDBTransaction): Promise<void> {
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

/**
 * Database `name` at `version`, or `undefined` when the browser keeps nothing:
 * `indexedDB` absent or throwing (an opaque-origin sandbox), the open failing,
 * or no answer within `ANSWER_MS`. `upgrade` builds its stores on first open,
 * and whichever a browser lacks once the version goes up. An open answering
 * too late is closed, so the game that gave up on it holds no connection it
 * never uses.
 */
export async function openKept(
  name: string,
  upgrade: (database: IDBDatabase) => void,
  version = 1,
): Promise<IDBDatabase | undefined> {
  let request: IDBOpenDBRequest;
  try {
    request = globalThis.indexedDB.open(name, version);
  } catch {
    return undefined;
  }
  request.addEventListener('upgradeneeded', () => {
    upgrade(request.result);
  });
  let late = false;
  const opened = new Promise<IDBDatabase | undefined>((resolve) => {
    request.addEventListener('success', () => {
      if (late) request.result.close();
      else resolve(request.result);
    });
    request.addEventListener('error', () => {
      resolve(undefined);
    });
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => {
      resolve(undefined);
    }, ANSWER_MS);
  });
  const database = await Promise.race([opened, timeout]);
  clearTimeout(timer);
  if (database === undefined) late = true;
  return database;
}
