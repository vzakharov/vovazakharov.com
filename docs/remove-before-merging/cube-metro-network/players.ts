// Simulated players on floor 20, each walking a room a step from `from`.
import { between, isSameRegion, nexts, SIDE, wallOf } from './floor';

/** The fewest steps out of a region of `k` cells a side, by one who knows every wall. */
export function shortest(from: number, k: number): number {
  const seen = new Set([from]);
  let ring = [from];
  for (let d = 1; ring.length; d += 1) {
    const next: number[] = [];
    for (const room of ring)
      for (const on of nexts(room)) {
        if (seen.has(on)) continue;
        if (!isSameRegion(on, from, k)) return d;
        seen.add(on);
        next.push(on);
      }
    ring = next;
  }
  return NaN;
}

export type Walked = {
  here: number;
  trodden: number;
  /** Steps over rooms already entered: the way back out of dead ends. */
  retraced: number;
  /** Rooms entered with no way on. */
  dead: number;
  /** Doors gone through for the first time, portals among them. */
  doors: number;
  visited: number;
};

/**
 * A player who remembers every room, told of at each new one. They go on to the
 * unentered room that costs least: steps to it, less `pull` times the headway
 * it makes along `head`. At `pull` 0 they wander to whatever is nearest.
 */
export function* explore(from: number, pull: number, head: readonly [number, number]): Generator<Walked> {
  const gain = (room: number) => (room % SIDE) * head[0] + Math.floor(room / SIDE) * head[1];
  const entered = new Set([from]);
  const at: Walked = { here: from, trodden: 0, retraced: 0, dead: 0, doors: 0, visited: 1 };
  for (;;) {
    const back = new Map<number, number>([[at.here, at.here]]);
    let [ring, best, cost, far] = [[at.here], -1, Infinity, 0];
    // A step makes a room of headway at most, so no ring further out can beat what this lets by.
    for (let d = 1; ring.length && d * (1 - pull) - pull * gain(at.here) < cost; d += 1) {
      const next: number[] = [];
      for (const room of ring)
        for (const on of nexts(room)) {
          if (back.has(on)) continue;
          back.set(on, room);
          if (entered.has(on)) next.push(on);
          else if (d - pull * gain(on) < cost) [cost, best, far] = [d - pull * gain(on), on, d];
        }
      ring = next;
    }
    if (best < 0) return;
    if (between(back.get(best)!, best) === 2) at.doors += 1;
    entered.add(best);
    at.here = best;
    at.trodden += far;
    at.retraced += far - 1;
    at.visited = entered.size;
    if (nexts(best).length === 1) at.dead += 1;
    yield at;
  }
}

const TURNS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const goes = (x: number, y: number, d: number): boolean =>
  (d === 1 ? wallOf(x, y, 'east') : d === 3 ? wallOf(x - 1, y, 'east') : d === 2 ? wallOf(x, y, 'south') : wallOf(x, y - 1, 'south')) > 0;

/**
 * A player who remembers nothing and never turns back but at a dead end: with a
 * `hand` on the wall, or taking any way on. Steps out of the region, `loop` the
 * length of the round a hand on the wall is caught in, neither past `cap`.
 */
export function forgets(from: number, k: number, hand: boolean, cap: number, roll: () => number): { out?: number; loop?: number } {
  let [x, y, d] = [from % SIDE, Math.floor(from / SIDE), Math.floor(roll() * 4)];
  const seen = new Map<string, number>();
  for (let steps = 0; steps < cap; ) {
    if (hand) {
      const was = seen.get(`${x}/${y}/${d}`);
      if (was !== undefined) return { loop: steps - was };
      seen.set(`${x}/${y}/${d}`, steps);
    }
    const ways = [3, 0, 1].map((t) => (d + t) % 4).filter((t) => goes(x, y, t));
    d = ways.length === 0 ? (d + 2) % 4 : ways[hand ? 0 : Math.floor(roll() * ways.length)]!;
    if (!goes(x, y, d)) continue;
    [x, y, steps] = [x + TURNS[d]![0], y + TURNS[d]![1], steps + 1];
    if (!isSameRegion(y * SIDE + x, from, k)) return { out: steps };
  }
  return {};
}
