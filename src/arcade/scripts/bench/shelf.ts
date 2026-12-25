/** A game by the name it is listed under. */
export type Listed = { name: string; text: string };

const PLACE = 'arcade-bench/';

/** What the page kept in this browser under `name`; `otherwise` where it kept nothing, or may not. */
export function recall<T>(name: string, otherwise: T): T {
  try {
    const kept = globalThis.localStorage.getItem(PLACE + name);
    return kept === null ? otherwise : (JSON.parse(kept) as T);
  } catch {
    return otherwise;
  }
}

export function remember(name: string, value: unknown): void {
  try {
    globalThis.localStorage.setItem(PLACE + name, JSON.stringify(value));
  } catch {
    // A page that may keep nothing plays all the same.
  }
}
