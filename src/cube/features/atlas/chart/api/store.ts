import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { answer, committed, openKept } from '@/scene/shared/lib/indexed-db';

import { pack, unpack } from '@/cube/shared/console';
import type { Cell, DoorWall, Room } from '@/cube/entities/world';

import type { Sighting } from '../../sight';

const DATABASE = 'cube-map';
const SEEN = 'seen';

/**
 * What a floor's map holds: the rooms crossed and the shut walls met, by key;
 * the keys of the walls among them opened, and of those found to be portals
 * by it; and of the rooms among them stood in.
 */
export type Known = {
  rooms: ReadonlyMap<string, Cell>;
  walls: ReadonlyMap<string, DoorWall>;
  opened: ReadonlySet<string>;
  portals: ReadonlySet<string>;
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
  walked: [],
};

/** A door's wall alone: an open door hands over its leaf too, which moves. */
const wallOf = (door: DoorWall): DoorWall =>
  pick(door, 'n', 'x', 'y', 'isEast');

/**
 * What a player has seen, kept in the browser's IndexedDB: one record a room
 * or a shut wall under `[world, n, x, y, what]`, so a floor reads back as one
 * key range and a re-planted world, its seed another, starts blank. What a
 * wall is — door or wall — is the maze's to say, so it is never kept; that a
 * portal was found is the player's, so it is, as a record of its own. Sights
 * are held in memory as they arrive and written behind; a browser that keeps
 * nothing leaves the map remembering for the page's life alone, which
 * `remembers` says.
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
  /** Takes in a room stood in. */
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
  'rooms' | 'walls' | 'opened' | 'portals' | 'walked',
  number
>;

/**
 * A room, the east or south wall of it, that wall opened or found to be a
 * portal, or the room stood in.
 */
const WHATS = [
  'room',
  'east',
  'south',
  'east-opened',
  'south-opened',
  'east-portal',
  'south-portal',
  'walked',
] as const;

const recordSchema = z.object({
  world: z.string(),
  n: z.number().int(),
  x: z.string().regex(/^-?\d+$/u),
  y: z.string().regex(/^-?\d+$/u),
  what: z.enum(WHATS),
});

/** What `export` packs: every store of the database, by name. */
const carriedSchema = z.object({ [SEEN]: z.array(recordSchema) });

type Row = z.infer<typeof recordSchema>;
type Floor = {
  rooms: Map<string, Cell>;
  walls: Map<string, DoorWall>;
  opened: Set<string>;
  portals: Set<string>;
  walked: Set<string>;
};

/** The key a floor's map holds `room` by. */
export const placeOf = ({ x, y }: Cell): string => `${String(x)}/${String(y)}`;
const sideOf = ({ isEast }: DoorWall): 'east' | 'south' =>
  isEast ? 'east' : 'south';
const wallKey = (wall: DoorWall): string => `${placeOf(wall)}/${sideOf(wall)}`;
const isPortalRow = (what: Row['what']): boolean => what.endsWith('-portal');
const isOpenedRow = (what: Row['what']): boolean => what.endsWith('-opened');

/** Floor `n`'s part of `rows`, whatever their world. */
function foundOf(n: number, rows: readonly Row[]): Found {
  const rooms: Room[] = [];
  const walked: Room[] = [];
  const walls: DoorWall[] = [];
  const opened: DoorWall[] = [];
  const portals: DoorWall[] = [];
  for (const { n: on, x, y, what } of rows) {
    if (on !== n) continue;
    const room = { n, x: BigInt(x), y: BigInt(y) };
    const wall = { ...room, isEast: what.startsWith('east') };
    if (what === 'room') rooms.push(room);
    else if (what === 'walked') walked.push(room);
    else if (isPortalRow(what)) portals.push(wall);
    else if (isOpenedRow(what)) opened.push(wall);
    else walls.push(wall);
  }
  return { rooms, walls, opened, portals, walked };
}

/** The map of `world`, the planted seed it was seen under. */
export function openAtlas(world: string): Atlas {
  const floors = new Map<number, Floor>();
  const reads = new Map<number, Promise<void>>();
  let remembers = true;
  const database = openKept(DATABASE, (opened) => {
    opened.createObjectStore(SEEN, {
      keyPath: ['world', 'n', 'x', 'y', 'what'],
    });
  }).then((opened) => {
    // A newer build asking to upgrade gets the database rather than waiting.
    opened?.addEventListener('versionchange', () => {
      opened.close();
    });
    return opened;
  });
  const refused = (): void => {
    remembers = false;
  };
  database
    .then((opened) => {
      if (opened === undefined) refused();
    })
    .catch(refused);

  const floorOf = (n: number): Floor => {
    const known = floors.get(n) ?? {
      rooms: new Map(),
      walls: new Map(),
      opened: new Set(),
      portals: new Set(),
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
    { rooms, walls, opened, portals, walked }: Found,
  ): Row[] => {
    const floor = floorOf(n);
    const fresh: Row[] = [];
    const row = ({ x, y }: Cell, what: Row['what']): Row => ({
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
      what: Row['what'],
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
    for (const room of walked) {
      mark(floor.walked, placeOf(room), room, 'walked');
    }
    return fresh;
  };

  /** The rows `range` holds, every one where it is left out. */
  const keptRows = async (range?: IDBKeyRange): Promise<Row[]> => {
    const opened = await database;
    if (opened === undefined) return [];
    const store = opened.transaction(SEEN, 'readonly').objectStore(SEEN);
    return z.array(recordSchema).parse(await answer(store.getAll(range)));
  };

  const takeKept = async (n: number): Promise<void> => {
    const range = IDBKeyRange.bound([world, n], [world, n + 1], false, true);
    known(n, foundOf(n, await keptRows(range)));
  };
  const read = async (n: number): Promise<void> => {
    const reading = reads.get(n) ?? takeKept(n);
    reads.set(n, reading);
    return reading;
  };

  /** The open database, or the refusal a console call reads. */
  const kept = async (): Promise<IDBDatabase> => {
    const opened = await database;
    if (opened === undefined) {
      throw new Error('This browser keeps no map, so there is none to carry');
    }
    return opened;
  };

  const write = async (rows: readonly Row[]): Promise<void> => {
    const opened = await database;
    if (opened === undefined) return;
    const store = opened.transaction(SEEN, 'readwrite').objectStore(SEEN);
    for (const row of rows) store.put(row);
    await committed(store.transaction);
  };

  const take = (n: number, found: Found): void => {
    const fresh = known(n, found);
    if (fresh.length > 0 && remembers) write(fresh).catch(refused);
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
    walk: (room) => {
      take(room.n, { ...FOUND_NONE, walked: [pick(room, 'n', 'x', 'y')] });
    },
    remembers: () => remembers,
    export: async () => {
      await kept();
      return pack({ [SEEN]: await keptRows() });
    },
    import: async (packed) => {
      const carried = carriedSchema.parse(await unpack(packed))[SEEN];
      await kept();
      const here = carried.filter((row) => row.world === world);
      for (const n of new Set(here.map((row) => row.n))) {
        known(n, foundOf(n, here));
      }
      await write(carried);
      const count = (kind: (what: Row['what']) => boolean): number =>
        carried.filter(({ what }) => kind(what)).length;
      return {
        rooms: count((what) => what === 'room'),
        walls: count((what) => what === 'east' || what === 'south'),
        opened: count(isOpenedRow),
        portals: count(isPortalRow),
        walked: count((what) => what === 'walked'),
      };
    },
  };
}
