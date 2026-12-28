import { type Cell, roomAt } from '@/cube/entities/world';

/**
 * The rooms of a floor that `read` answers with, at each call, as `split` lists
 * those of every floor: each by its `roomKey`, with what is told of it. A map
 * asks every frame, so they are sorted by floor again only once `read` answers
 * with another object.
 */
export function byFloor<Told extends object, About extends object>(
  read: () => Told,
  split: (told: Told) => Iterable<readonly [key: string, about: About]>,
): (n: number) => ReadonlyArray<Cell & About> {
  let sorted: { told: Told; floors: Map<number, Array<Cell & About>> } | null =
    null;
  return (n) => {
    const told = read();
    if (sorted?.told !== told) {
      const floors = new Map<number, Array<Cell & About>>();
      for (const [key, about] of split(told)) {
        const { n: on, ...cell } = roomAt(key);
        const floor = floors.get(on) ?? [];
        floor.push({ ...cell, ...about });
        floors.set(on, floor);
      }
      sorted = { told, floors };
    }
    return sorted.floors.get(n) ?? [];
  };
}
