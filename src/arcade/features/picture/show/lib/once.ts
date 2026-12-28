/** `value` once it is first wanted, and the same from then on. */
export function once<T>(value: () => T): () => T {
  let made: { of: T } | null = null;
  return () => {
    made ??= { of: value() };
    return made.of;
  };
}
