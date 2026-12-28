/**
 * A floor's part of what `read` answers, as `split` shares it out among the
 * floors, at each call. A map asks every frame, so it is shared out again only
 * once `read` answers with another object.
 */
export function byFloor<Told extends object, Room>(
  read: () => Told,
  split: (told: Told) => Iterable<readonly [n: number, room: Room]>,
): (n: number) => readonly Room[] {
  let shared: { told: Told; floors: Map<number, Room[]> } | null = null;
  return (n) => {
    const told = read();
    if (shared?.told !== told) {
      const floors = new Map<number, Room[]>();
      for (const [on, room] of split(told)) {
        const floor = floors.get(on) ?? [];
        floor.push(room);
        floors.set(on, floor);
      }
      shared = { told, floors };
    }
    return shared.floors.get(n) ?? [];
  };
}
