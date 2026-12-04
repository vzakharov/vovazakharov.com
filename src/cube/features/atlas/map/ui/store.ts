import { z } from 'zod';

import { answer, committed, openKept } from '@/scene/shared/lib/indexed-db';

import { pack, unpack } from '@/cube/shared/lib/packed';
import type { Cell, DoorWall, Room } from '@/cube/entities/world';

import type { Sighting } from '../../sight';

const DATABASE = 'cube-map';
const SEEN = 'seen';

/** What a floor's map holds: the rooms crossed and the shut walls met, by key. */
export type Known = {
  rooms: ReadonlyMap<string, Cell>;
  walls: ReadonlyMap<string, DoorWall>;
};

/**
 * What a player has seen, kept in the browser's IndexedDB: one record a room
 * or a shut wall under `[world, n, x, y, what]`, so a floor reads back as one
 * key range and a re-planted world, its seed another, starts blank. What a
 * wall is — door or wall — is the maze's to say, so it is never kept. Sights
 * are held in memory as they arrive and written behind; a browser that keeps
 * nothing leaves the map remembering for the page's life alone, which
 * `remembers` says.
 */
export type Atlas = {
  /** Floor `n` as seen so far, asked for on the first call; empty until read. */
  floor: (n: number) => Known;
  /** Takes in a look at floor `n`. */
  remember: (n: number, sighting: Sighting) => void;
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

/** What an import held: its rooms and shut walls, every world's. */
type Imported = { rooms: number; walls: number };

/** A room, or the east or south wall of it. */
const WHATS = ['room', 'east', 'south'] as const;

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
type Floor = { rooms: Map<string, Cell>; walls: Map<string, DoorWall> };

const placeOf = ({ x, y }: Cell): string => `${String(x)}/${String(y)}`;
const sideOf = ({ isEast }: DoorWall): Row['what'] =>
  isEast ? 'east' : 'south';
const wallKey = (wall: DoorWall): string => `${placeOf(wall)}/${sideOf(wall)}`;

/** Floor `n`'s rooms and walls among `rows`, whatever their world. */
function sightingOf(n: number, rows: readonly Row[]): Sighting {
  const rooms: Room[] = [];
  const walls: DoorWall[] = [];
  for (const { n: on, x, y, what } of rows) {
    if (on !== n) continue;
    const room = { n, x: BigInt(x), y: BigInt(y) };
    if (what === 'room') rooms.push(room);
    else walls.push({ ...room, isEast: what === 'east' });
  }
  return { rooms, walls };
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
    const known = floors.get(n) ?? { rooms: new Map(), walls: new Map() };
    floors.set(n, known);
    return known;
  };

  /** Takes `rooms` and `walls` into floor `n`, yielding what it did not hold. */
  const known = (n: number, { rooms, walls }: Sighting): Row[] => {
    const floor = floorOf(n);
    const fresh: Row[] = [];
    const row = ({ x, y }: Cell, what: Row['what']): Row => ({
      world,
      n,
      x: String(x),
      y: String(y),
      what,
    });
    for (const room of rooms) {
      const key = placeOf(room);
      if (floor.rooms.has(key)) continue;
      floor.rooms.set(key, room);
      fresh.push(row(room, 'room'));
    }
    for (const wall of walls) {
      const key = wallKey(wall);
      if (floor.walls.has(key)) continue;
      floor.walls.set(key, wall);
      fresh.push(row(wall, sideOf(wall)));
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
    known(n, sightingOf(n, await keptRows(range)));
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

  return {
    floor: (n) => {
      if (!asked.has(n)) {
        asked.add(n);
        read(n).catch(refused);
      }
      return floorOf(n);
    },
    remember: (n, sighting) => {
      const fresh = known(n, sighting);
      if (fresh.length > 0 && remembers) write(fresh).catch(refused);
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
        known(n, sightingOf(n, here));
      }
      await write(carried);
      const rooms = carried.filter(({ what }) => what === 'room').length;
      return { rooms, walls: carried.length - rooms };
    },
  };
}
