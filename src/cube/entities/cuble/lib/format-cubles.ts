const COUNT = new Intl.NumberFormat('en-US');

/**
 * A count of cubles, without their mark: grouped in thousands, as
 * `10,000,000`. Cubles come whole, so a fraction or a negative throws.
 */
export function formatCubles(count: number): string {
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new RangeError(`Not a count of cubles: ${count}`);
  }
  return COUNT.format(count);
}
