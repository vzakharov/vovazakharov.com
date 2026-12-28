/** One of `list`, each as likely as its weight, by a draw `at` from 0 to 1. */
export function drawn<T>(
  list: readonly T[],
  weight: (item: T) => number,
  at: number,
): T {
  let left = at * list.reduce((sum, item) => sum + weight(item), 0);
  const found = list.find((item) => (left -= weight(item)) <= 0);
  return found ?? sure(list.at(-1));
}

/** Whichever of `list` has the most of `worth`, the first of them if several do. */
export function most<T>(list: readonly T[], worth: (item: T) => number): T {
  let best = sure(list[0]);
  for (const item of list) if (worth(item) > worth(best)) best = item;
  return best;
}

/** A value the race's own rules put there. Its absence is a bug, so it throws. */
export function sure<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error('The race lost track of something that has to be there');
  }
  return value;
}
