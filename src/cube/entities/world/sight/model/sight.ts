import {
  distinctRooms,
  parent,
  type Pose,
  type Room,
  roomKey,
} from '../../room';
import {
  areaKey,
  areasOf,
  type Half,
  HALVES,
  type HoleOf,
  openNeighbours,
  type Walls,
} from '../../wall';
import { type Band, bandsAbout } from './bands';
import {
  type Lines,
  linesOver,
  linesWithin,
  reachBetween,
} from './sight-lines';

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

const children = ({ n, x, y }: Room): Room[] =>
  [0n, 1n].flatMap((j) =>
    [0n, 1n].map((i) => ({ n: n + 1, x: 2n * x + i, y: 2n * y + j })),
  );

/**
 * The rooms of `seat`'s floor some straight line from inside `seat` reaches
 * through open walls and the gaps in closed ones, none farther than `far` room
 * sides from it, `seat` the first of them: what some eye anywhere in the seat
 * sees.
 *
 * A straight line goes north all its way or south, band by band, so every walk
 * over one edge after the other that some line makes is followed, with the
 * lines that make it, and ends where there is none.
 */
export function seenFrom(seat: Room, far: number, walls: Walls): Room[] {
  const { bandsOf, waysOf } = bandsAbout(seat, far, walls);
  /** Enough for a line to get from one end of a band to the other between its edges. */
  const most = 4 * (far + 2);
  const seen = new Map([[roomKey(seat), seat]]);
  const walk = (band: Band, lines: Lines, edge: Half): void => {
    for (const { into, within } of waysOf(band, edge)) {
      const through = linesWithin(lines, band.edges[edge], within);
      if (through.length === 0) continue;
      const [west, east] = reachBetween(through, into.edges);
      for (const { area, key, across } of into.pieces) {
        if (across[0] < east && across[1] > west) seen.set(key, area.room);
      }
      walk(into, through, edge);
    }
  };
  for (const area of areasOf(walls, seat)) {
    for (const band of bandsOf(area)) {
      for (const { area: one, key, across } of band.pieces) {
        seen.set(key, one.room);
        if (areaKey(one) !== areaKey(area)) continue;
        for (const lines of linesOver(across, band.edges, most)) {
          for (const edge of HALVES) walk(band, lines, edge);
        }
      }
    }
  }
  return [...seen.values()];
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
  const near = distinctRooms(
    [own, ...openNeighbours(walls, own)].flatMap((seat) =>
      seenFrom(seat, far, walls),
    ),
  );
  const overhead = n > 1 ? parent(pose) : null;
  return {
    near,
    above:
      overhead === null ? [] : distinctRooms(near.map((room) => parent(room))),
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
