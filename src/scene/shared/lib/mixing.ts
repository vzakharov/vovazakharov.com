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
