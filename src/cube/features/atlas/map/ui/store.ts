import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { answer, committed, openKept } from '@/scene/shared/lib/indexed-db';

import { pack, unpack } from '@/cube/shared/console';
import type { Cell, DoorWall, Room } from '@/cube/entities/world';

import type { Sighting } from '../../sight';

const DATABASE = 'cube-map';
const SEEN = 'seen';

/**
 * What a floor's map holds: the rooms crossed and the shut walls met, by key,
 * the keys of the walls among them found to be portals, by opening one, and
 * of the rooms among them stood in.
 */
export type Known = {
  rooms: ReadonlyMap<string, Cell>;
  walls: ReadonlyMap<string, DoorWall>;
  portals: ReadonlySet<string>;
  walked: ReadonlySet<string>;
};

/** A look at a floor, the portals it found and the rooms it was taken from. */
type Found = Sighting & {
  portals: readonly DoorWall[];
  walked: readonly Room[];
};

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
  /** Takes in a look at floor `n`. */
  remember: (n: number, sighting: Sighting) => void;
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

/** What an import held: its rooms, shut walls, portals found and rooms walked, every world's. */
type Imported = { rooms: number; walls: number; portals: number; walked: number };

/**
 * A room, the east or south wall of it, that wall found to be a portal, or
 * the room stood in.
 */
const WHATS = [
  'room',
  'east',
  'south',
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
  portals: Set<string>;
  walked: Set<string>;
};

const placeOf = ({ x, y }: Cell): string => `${String(x)}/${String(y)}`;
const sideOf = ({ isEast }: DoorWall): 'east' | 'south' =>
  isEast ? 'east' : 'south';
const wallKey = (wall: DoorWall): string => `${placeOf(wall)}/${sideOf(wall)}`;
const isPortalRow = (what: Row['what']): boolean => what.endsWith('-portal');

/** Floor `n`'s rooms, walls, portals and rooms walked among `rows`, whatever their world. */
function foundOf(n: number, rows: readonly Row[]): Found {
  const rooms: Room[] = [];
  const walls: DoorWall[] = [];
  const portals: DoorWall[] = [];
  const walked: Room[] = [];
  for (const { n: on, x, y, what } of rows) {
    if (on !== n) continue;
    const room = { n, x: BigInt(x), y: BigInt(y) };
    if (what === 'room' || what === 'walked') {
      (what === 'room' ? rooms : walked).push(room);
      continue;
    }
    const wall = { ...room, isEast: what.startsWith('east') };
    (isPortalRow(what) ? portals : walls).push(wall);
  }
  return { rooms, walls, portals, walked };
}

/** The map of `world`, the planted seed it was seen under. */
export function openAtlas(world: string): Atlas {
  const floors = new Map<number, Floor>();
  const asked = new Set<number>();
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
      portals: new Set(),
      walked: new Set(),
    };
    floors.set(n, known);
    return known;
  };

  /**
   * Takes a look into floor `n`, yielding the rows it did not hold; a portal
   * is a wall too, and a room walked a room.
   */
  const known = (
    n: number,
    { rooms, walls, portals, walked }: Found,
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
    for (const wall of [...walls, ...portals]) {
      const key = wallKey(wall);
      if (floor.walls.has(key)) continue;
      floor.walls.set(key, wall);
      fresh.push(row(wall, sideOf(wall)));
    }
    for (const portal of portals) {
      const key = wallKey(portal);
      if (floor.portals.has(key)) continue;
      floor.portals.add(key);
      fresh.push(row(portal, `${sideOf(portal)}-portal`));
    }
    for (const room of walked) {
      const key = placeOf(room);
      if (floor.walked.has(key)) continue;
      floor.walked.add(key);
      fresh.push(row(room, 'walked'));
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

  const read = async (n: number): Promise<void> => {
    const range = IDBKeyRange.bound([world, n], [world, n + 1], false, true);
    known(n, foundOf(n, await keptRows(range)));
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
      if (!asked.has(n)) {
        asked.add(n);
        read(n).catch(refused);
      }
      return floorOf(n);
    },
    remember: (n, sighting) => {
      take(n, { ...sighting, portals: [], walked: [] });
    },
    discover: ({ n, x, y, isEast }) => {
      // The wall alone: an open door hands over its leaf too, which moves.
      const portals = [{ n, x, y, isEast }];
      take(n, { rooms: [], walls: [], portals, walked: [] });
    },
    walk: (room) => {
      const walked = [pick(room, 'n', 'x', 'y')];
      take(room.n, { rooms: [], walls: [], portals: [], walked });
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
        portals: count(isPortalRow),
        walked: count((what) => what === 'walked'),
      };
    },
  };
}
