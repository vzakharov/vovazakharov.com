import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { pack, unpack } from '@/cube/shared/console';
import { type Keeping, SEEN, type Seen } from '@/cube/shared/keeping';
import {
  type Cell,
  type DoorWall,
  type EastOrSouth,
  isSameCell,
  type Room,
  stepped,
  STEPS,
  wallAcross,
} from '@/cube/entities/world';

import type { Sighting } from '../../sight';

/**
 * What a floor's map holds: the rooms crossed and the shut walls met, by key;
 * the keys of the walls among them opened, and of those found to be portals by
 * it; of the walls that a look or the player went through from room to room; and
 * of the rooms among them stood in.
 */
export type Known = {
  rooms: ReadonlyMap<string, Cell>;
  walls: ReadonlyMap<string, DoorWall>;
  opened: ReadonlySet<string>;
  portals: ReadonlySet<string>;
  crossed: ReadonlySet<string>;
  walked: ReadonlySet<string>;
};

/** A look at a floor, the doors opened and portals found, and the rooms stood in. */
type Found = Sighting & {
  opened: readonly DoorWall[];
  portals: readonly DoorWall[];
  walked: readonly Room[];
};

const FOUND_NONE: Found = {
  rooms: [],
  walls: [],
  opened: [],
  portals: [],
  crossed: [],
  walked: [],
};

/** A door's wall alone: an open door hands over its leaf too, which moves. */
const wallOf = (door: DoorWall): DoorWall =>
  pick(door, 'n', 'x', 'y', 'isEast');

/**
 * What the page's player has seen, kept by `Keeping`: one record a room or a
 * shut wall, so a floor reads back alone and a re-planted world, its seed
 * another, starts blank. Another maze picked for the same world keeps the map,
 * its path running through the new walls. What a wall is — door or wall — is the
 * maze's to say, so it is never kept; that a portal was found is the player's,
 * so it is, as a record of its own. Sights are held in memory as they arrive and
 * written behind; a browser that keeps nothing leaves the map remembering for
 * the page's life alone, which `remembers` says. The map goes blank when its
 * player leaves the page; one who signs in keeps what was walked signed out.
 */
export type Atlas = {
  /** Floor `n` as seen so far, asked for on the first call; empty until read. */
  floor: (n: number) => Known;
  /** Resolves once `floor` has all the browser keeps of floor `n`. */
  read: (n: number) => Promise<void>;
  /** Takes in a look at floor `n`. */
  remember: (n: number, sighting: Sighting) => void;
  /** Takes in a door opened. */
  open: (door: DoorWall) => void;
  /** Takes in a door opened and found to be a portal. */
  discover: (portal: DoorWall) => void;
  /** Takes in a room stood in, and the way into it from the one before. */
  walk: (room: Room) => void;
  /** False once the browser has refused to keep the map, or never could. */
  remembers: () => boolean;
  /** Everything kept, every world's, packed into one line for `import`. */
  export: () => Promise<string>;
  /**
   * Takes in what `export` packed in another browser, beside what this one
   * keeps, which it never drops; the map shows it at once.
   */
  import: (packed: string) => Promise<Imported>;
};

/** What an import held, every world's, by what its records are. */
type Imported = Record<
  'rooms' | 'walls' | 'opened' | 'portals' | 'crossed' | 'walked',
  number
>;

/** What `export` packs: every world's map, by the name of its section. */
const carriedSchema = z.object({ seen: z.array(SEEN) });

type Floor = {
  rooms: Map<string, Cell>;
  walls: Map<string, DoorWall>;
  opened: Set<string>;
  portals: Set<string>;
  crossed: Set<string>;
  walked: Set<string>;
};

/** The key a floor's map holds `room` by. */
export const placeOf = ({ x, y }: Cell): string => `${String(x)}/${String(y)}`;
/** A wall of a floor's map, which says itself what floor it is of. */
type WallHere = Cell & EastOrSouth;
const sideOf = ({ isEast }: WallHere): 'east' | 'south' =>
  isEast ? 'east' : 'south';
/** The key a floor's map holds `wall` by. */
export const wallKey = (wall: WallHere): string =>
  `${placeOf(wall)}/${sideOf(wall)}`;
const isPortalRow = (what: Seen['what']): boolean => what.endsWith('-portal');
const isOpenedRow = (what: Seen['what']): boolean => what.endsWith('-opened');
const isCrossedRow = (what: Seen['what']): boolean => what.endsWith('-crossed');

/** Floor `n`'s part of `rows`, whatever their world. */
function foundOf(n: number, rows: readonly Seen[]): Found {
  const rooms: Room[] = [];
  const walked: Room[] = [];
  const walls: DoorWall[] = [];
  const opened: DoorWall[] = [];
  const portals: DoorWall[] = [];
  const crossed: DoorWall[] = [];
  for (const { n: on, x, y, what } of rows) {
    if (on !== n) continue;
    const room = { n, x: BigInt(x), y: BigInt(y) };
    const wall = { ...room, isEast: what.startsWith('east') };
    if (what === 'room') rooms.push(room);
    else if (what === 'walked') walked.push(room);
    else if (isPortalRow(what)) portals.push(wall);
    else if (isOpenedRow(what)) opened.push(wall);
    else if (isCrossedRow(what)) crossed.push(wall);
    else walls.push(wall);
  }
  return { rooms, walls, opened, portals, crossed, walked };
}

/** The map of `world`, the planted seed it was seen under, as `keeping` keeps it. */
export function openAtlas(world: string, keeping: Keeping): Atlas {
  const floors = new Map<number, Floor>();
  const reads = new Map<number, Promise<void>>();
  let remembers = true;
  /** The room stood in last. */
  let stoodIn: Room | null = null;
  const refused = (): void => {
    remembers = false;
  };
  keeping
    .keeps()
    .then((keeps) => {
      if (!keeps) refused();
    })
    .catch(refused);
  keeping.subscribe((event) => {
    if (event === 'wrote') return;
    reads.clear();
    if (event === 'left') floors.clear();
  });

  const floorOf = (n: number): Floor => {
    const known = floors.get(n) ?? {
      rooms: new Map(),
      walls: new Map(),
      opened: new Set(),
      portals: new Set(),
      crossed: new Set(),
      walked: new Set(),
    };
    floors.set(n, known);
    return known;
  };

  /**
   * Takes a look into floor `n`, yielding the rows it did not hold; a door
   * opened or a portal is a wall too, and a room walked a room.
   */
  const known = (
    n: number,
    { rooms, walls, opened, portals, crossed, walked }: Found,
  ): Seen[] => {
    const floor = floorOf(n);
    const fresh: Seen[] = [];
    const row = ({ x, y }: Cell, what: Seen['what']): Seen => ({
      world,
      n,
      x: String(x),
      y: String(y),
      what,
    });
    for (const room of [...rooms, ...walked]) {
      const key = placeOf(room);
      if (floor.rooms.has(key)) continue;
      floor.rooms.set(key, room);
      fresh.push(row(room, 'room'));
    }
    for (const wall of [...walls, ...opened, ...portals]) {
      const key = wallKey(wall);
      if (floor.walls.has(key)) continue;
      floor.walls.set(key, wall);
      fresh.push(row(wall, sideOf(wall)));
    }
    const mark = (
      keys: Set<string>,
      key: string,
      at: Cell,
      what: Seen['what'],
    ): void => {
      if (keys.has(key)) return;
      keys.add(key);
      fresh.push(row(at, what));
    };
    for (const door of opened) {
      mark(floor.opened, wallKey(door), door, `${sideOf(door)}-opened`);
    }
    for (const portal of portals) {
      mark(floor.portals, wallKey(portal), portal, `${sideOf(portal)}-portal`);
    }
    for (const way of crossed) {
      mark(floor.crossed, wallKey(way), way, `${sideOf(way)}-crossed`);
    }
    for (const room of walked) {
      mark(floor.walked, placeOf(room), room, 'walked');
    }
    return fresh;
  };

  const takeKept = async (n: number): Promise<void> => {
    const floor = floorOf(n);
    const rows = await keeping.floor(world, n);
    // Read for a player who has left the page meanwhile.
    if (floors.get(n) === floor) known(n, foundOf(n, rows));
  };
  const read = async (n: number): Promise<void> => {
    const reading = reads.get(n) ?? takeKept(n);
    reads.set(n, reading);
    return reading;
  };

  /** Throws where a console call has no map to carry. */
  const assertKept = async (): Promise<void> => {
    if (!(await keeping.keeps())) {
      throw new Error('This browser keeps no map, so there is none to carry');
    }
  };

  const take = (n: number, found: Found): void => {
    const fresh = known(n, found);
    if (fresh.length > 0 && remembers) keeping.see(fresh).catch(refused);
  };

  /** The way from the room stood in last into `room`, now the last, where one is beside the other. */
  const wayInto = (room: Room): DoorWall[] => {
    const from = stoodIn;
    stoodIn = room;
    if (from?.n !== room.n || isSameCell(from, room)) return [];
    return STEPS.filter((step) => isSameCell(stepped(from, step), room)).map(
      (step) => wallAcross(from, step),
    );
  };

  return {
    floor: (n) => {
      read(n).catch(refused);
      return floorOf(n);
    },
    read,
    remember: (n, sighting) => {
      take(n, { ...FOUND_NONE, ...sighting });
    },
    open: (door) => {
      take(door.n, { ...FOUND_NONE, opened: [wallOf(door)] });
    },
    discover: (portal) => {
      take(portal.n, { ...FOUND_NONE, portals: [wallOf(portal)] });
    },
    walk: (stood) => {
      const room = pick(stood, 'n', 'x', 'y');
      const crossed = wayInto(room);
      take(room.n, { ...FOUND_NONE, crossed, walked: [room] });
    },
    remembers: () => remembers,
    export: async () => {
      await assertKept();
      return pack({ seen: await keeping.map() });
    },
    import: async (packed) => {
      const { seen: carried } = carriedSchema.parse(await unpack(packed));
      await assertKept();
      const here = carried.filter((row) => row.world === world);
      for (const n of new Set(here.map((row) => row.n))) {
        known(n, foundOf(n, here));
      }
      await keeping.see(carried);
      const count = (kind: (what: Seen['what']) => boolean): number =>
        carried.filter(({ what }) => kind(what)).length;
      return {
        rooms: count((what) => what === 'room'),
        walls: count((what) => what === 'east' || what === 'south'),
        opened: count(isOpenedRow),
        portals: count(isPortalRow),
        crossed: count(isCrossedRow),
        walked: count((what) => what === 'walked'),
      };
    },
  };
}
