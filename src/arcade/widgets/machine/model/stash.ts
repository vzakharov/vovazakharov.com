/** A few things at hand by their keys: the one asked for last is the last to go. */
export type Stash<T> = {
  get: (key: string) => T | undefined;
  put: (key: string, thing: T) => void;
  drop: (key: string) => void;
  clear: () => void;
};

/** A stash of `most` things. */
export function stashOf<T>(most: number): Stash<T> {
  const things = new Map<string, T>();
  const put = (key: string, thing: T): void => {
    things.delete(key);
    things.set(key, thing);
    const [oldest] = things.keys();
    if (things.size > most && oldest !== undefined) things.delete(oldest);
  };
  return {
    get: (key) => {
      const thing = things.get(key);
      if (thing !== undefined) put(key, thing);
      return thing;
    },
    put,
    drop: (key) => {
      things.delete(key);
    },
    clear: () => {
      things.clear();
    },
  };
}
