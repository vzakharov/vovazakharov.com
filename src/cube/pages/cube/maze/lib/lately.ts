/**
 * Up to `size` things by key, told by whoever works them out or worked out
 * here: where there is no room for another, the one longest unasked for makes
 * way.
 */
export function lately<T extends object>(size: number) {
  const kept = new Map<string, T>();
  const tell = (key: string, thing: T): void => {
    kept.delete(key);
    const [oldest] = kept.keys();
    if (oldest !== undefined && kept.size >= size) kept.delete(oldest);
    kept.set(key, thing);
  };
  return {
    tell,
    /** What is kept under `key`, or what `make` gives, kept from then on. */
    get: (key: string, make: () => T): T => {
      const thing = kept.get(key) ?? make();
      tell(key, thing);
      return thing;
    },
    has: (key: string): boolean => kept.has(key),
    keys: (): string[] => [...kept.keys()],
  };
}
