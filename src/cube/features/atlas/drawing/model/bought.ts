import {
  type Cell,
  isViewers,
  type Lots,
  roomAt,
  type WithLots,
} from '@/cube/entities/world';

export type Whose = {
  /** Whether the viewer is who bought it. */
  isOwn: boolean;
};

/** A room of one floor somebody bought, and the public ID it went to. */
export type Bought = Cell & Whose & { owner: string };

/** The rooms of `lots`, by floor. */
function byFloor(lots: Lots): ReadonlyMap<number, readonly Bought[]> {
  const floors = new Map<number, Bought[]>();
  for (const [key, { owner }] of lots.sold) {
    const { n, ...room } = roomAt(key);
    const floor = floors.get(n) ?? [];
    floor.push({ ...room, owner, isOwn: isViewers(lots, key) });
    floors.set(n, floor);
  }
  return floors;
}

/**
 * A floor's rooms bought, as `lots` has them at each call. A map asks every
 * frame, so they are sorted by floor again only once `lots` answers with
 * another object.
 */
export function boughtFrom(
  lots: WithLots['lots'],
): (n: number) => readonly Bought[] {
  let sorted: { lots: Lots; floors: ReturnType<typeof byFloor> } | null = null;
  return (n) => {
    const now = lots();
    if (sorted?.lots !== now) sorted = { lots: now, floors: byFloor(now) };
    return sorted.floors.get(n) ?? [];
  };
}
