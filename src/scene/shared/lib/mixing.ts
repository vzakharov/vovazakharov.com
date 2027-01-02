/** What lies `share` of the way from `a` to `b`. */
type Between<Value> = (a: Value, b: Value, share: number) => Value;

/** A blend of two things alike, each of `fields` by `how`; whatever else they hold is the second's. */
export const mixing =
  <Field extends string, Value>(
    fields: readonly Field[],
    how: Between<Value>,
  ) =>
  <Whole extends Readonly<Record<Field, Value>>>(
    from: Whole,
    to: Whole,
    share: number,
  ): Whole => {
    const mixed: Partial<Record<Field, Value>> = {};
    for (const field of fields) {
      mixed[field] = how(from[field], to[field], share);
    }
    return { ...to, ...mixed };
  };

/** Some of a whole to be laid over the rest of it, and by how much: 0 not at all, 1 wholly. */
export type Layer<Whole> = readonly [share: number, layer: Partial<Whole>];

/** `whole` with each of `layers` laid over it in turn, by its share, `between` blending the two. */
export function layered<Whole extends object>(
  whole: Whole,
  layers: ReadonlyArray<Layer<Whole>>,
  between: Between<Whole>,
): Whole {
  let now = whole;
  for (const [share, layer] of layers) {
    if (share <= 0) continue;
    now = between(now, { ...now, ...layer }, share);
  }
  return now;
}
