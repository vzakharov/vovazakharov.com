/** What a browser keeps `entries` in, refusing any more once it `isFull`. */
export function storageOf(entries: Record<string, string> = {}) {
  const held = new Map(Object.entries(entries));
  const storage = {
    held,
    isFull: false,
    get length() {
      return held.size;
    },
    key: (i: number) => [...held.keys()][i] ?? null,
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, text: string) => {
      if (storage.isFull) throw new Error('Quota exceeded');
      held.set(key, text);
    },
    removeItem: (key: string) => {
      held.delete(key);
    },
  };
  return storage;
}

/** A browser that keeps nothing, as in a private window. */
export const refusing = (): never => {
  throw new Error('Access is denied');
};
