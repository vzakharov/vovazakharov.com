import { type Pose, type Room, roomKey } from '../../room';
import { areasOf, gapsOf } from './areas';
import { type Bay, baysAbout } from './bays';
import type { HoleOf } from './hole';
import { ANY_LINE, goOver, type Lines, linesThrough } from './sight-lines';
import type { Walls } from './walls';

/** What an eye sees on its own floor and up, which no hole decides. */
export type Sight = {
  /** Floor `n`'s rooms in sight, the eye's own first. */
  near: readonly Room[];
  /** Floor `n − 1`'s rooms over `near`, whose slab is `near`'s ceiling. */
  above: readonly Room[];
  /** The room over the eye's, seen through the ceiling's hole. */
  overhead: Room | null;
  /** The room whose slab is `overhead`'s ceiling; null where that is the lid. */
  topmost: Room | null;
};

/** The rooms an eye can see, by the part each plays in its picture. */
export type View = Sight & {
  /** Floor `n + 1`'s rooms under `near`'s holes, the only way down the eye sees. */
  below: readonly Room[];
};

/**
 * The rooms of `view` whose furniture and signs the eye may see. The room
 * overhead is left out: it is seen only through its own hole.
 */
export const furnishedRooms = ({ near, below }: View): Room[] => [
  ...near,
  ...below,
];

const unique = (rooms: readonly Room[]): Room[] => [
  ...new Map(rooms.map((room) => [roomKey(room), room])).values(),
];

/** The room of floor `n − 1` over `room`. */
export const parent = ({ n, x, y }: Room): Room => ({
  n: n - 1,
  x: x >> 1n,
  y: y >> 1n,
});

const across = (a: bigint, b: bigint): bigint => (a > b ? a - b : b - a);

/** How many rooms on from `a` its floor's room `b` is, going straight whatever stands between. */
export const straightSteps = (a: Room, b: Room): bigint =>
  across(a.x, b.x) + across(a.y, b.y);

const children = ({ n, x, y }: Room): Room[] =>
  [0n, 1n].flatMap((j) =>
    [0n, 1n].map((i) => ({ n: n + 1, x: 2n * x + i, y: 2n * y + j })),
  );

/**
 * The rooms of `seat`'s floor some straight line from inside `seat` reaches
 * through open walls and the gaps in closed ones, none farther than `far` room
 * sides from it, `seat` the first of them.
 *
 * Every such line crosses the seat's own wall, so it starts inside the seat;
 * the set is what some eye anywhere in the seat sees. A bay no line comes into
 * is out of sight along with everything past it.
 *
 * Every walk from bay to bay some line makes is followed, so what lies past a
 * bay is seen along each walk that reaches it, whatever order the walls are
 * tried in. A straight line enters no bay twice, so a walk never re-enters its
 * own; the far bound and the closing arcs bound the rest. Walks multiply with
 * the loops in reach, so open floor is crossed a bay at a time: gone over room
 * by room, a hall has more ways across it than can be walked.
 */
export function seenFrom(seat: Room, far: number, walls: Walls): Room[] {
  const { bayOf, openingsOf } = baysAbout(seat, far, walls);
  const seen = new Map([[roomKey(seat), seat]]);
  const onWalk = new Set<Bay>();
  const walk = (bay: Bay, lines: Lines): void => {
    onWalk.add(bay);
    for (const { into, left, right } of openingsOf(bay)) {
      if (onWalk.has(into)) continue;
      const through = linesThrough(lines, left, right);
      if (through === null) continue;
      for (const { room, key, at } of into.rooms) {
        if (seen.has(key)) continue;
        if (into.rooms.length === 1 || goOver(through, at)) seen.set(key, room);
      }
      walk(into, through);
    }
    onWalk.delete(bay);
  };
  for (const area of areasOf(walls, seat)) walk(bayOf(area), ANY_LINE);
  return [...seen.values()];
}

/** The rooms of its floor a body in `room` may step into, wherever in it it stands. */
const openNeighbours = (walls: Walls, room: Room): Room[] =>
  unique(
    areasOf(walls, room).flatMap((area) =>
      gapsOf(walls, area).map(({ into }) => into.room),
    ),
  );

/**
 * The rooms of `from`'s floor by how few steps through open walls lead there:
 * itself, then ring by ring.
 */
export function* ringsFrom(walls: Walls, from: Room): Generator<Room[]> {
  const seen = new Set([roomKey(from)]);
  let ring = [from];
  while (ring.length > 0) {
    yield ring;
    ring = ring.flatMap((room) =>
      openNeighbours(walls, room).filter((next) => {
        const key = roomKey(next);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
    );
  }
}

/**
 * What an eye at `pose` sees on its floor and up: floor `n`'s rooms some line
 * of sight reaches through open walls, within `far` room sides, and the floors
 * above them that its holes open onto. Lines are taken from anywhere in the
 * eye's room or a room it opens into, so a mesh built on entering a room holds
 * wherever the eye goes until the next room's mesh replaces it.
 */
export function sight(pose: Pose, far: number, walls: Walls): Sight {
  const { n, x, y } = pose;
  const own: Room = { n, x, y };
  const near = unique(
    [own, ...openNeighbours(walls, own)].flatMap((seat) =>
      seenFrom(seat, far, walls),
    ),
  );
  const overhead = n > 1 ? parent(pose) : null;
  return {
    near,
    above: overhead === null ? [] : unique(near.map((room) => parent(room))),
    overhead,
    topmost: overhead !== null && overhead.n > 1 ? parent(overhead) : null,
  };
}

/**
 * `seen` and the floor under it, which shows only through a hole: the children
 * of each near room that has one. A room `holeOf` gives none — the last floor's
 * every room — adds nothing, so a floor past the last is never asked for.
 */
export const withBelow = (seen: Sight, holeOf: HoleOf): View => ({
  ...seen,
  below: seen.near
    .filter((room) => holeOf(room) !== null)
    .flatMap((room) => children(room)),
});

/** Every room whose slab `seen` draws, so whose hole it has to know. */
export const slabRooms = ({ near, above, topmost }: Sight): Room[] => [
  ...near,
  ...above,
  ...(topmost === null ? [] : [topmost]),
];
