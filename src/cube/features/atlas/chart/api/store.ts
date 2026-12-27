import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { pack, unpack } from '@/cube/shared/console';
import { type Keeping, SEEN, type Seen } from '@/cube/shared/keeping';
import {
  type Cell,
  type Doors,
  type DoorWall,
  isSameCell,
  type Room,
  stepped,
  STEPS,
  wallAcross,
  type Walls,
} from '@/cube/entities/world';

import type { Sighting } from '../../sight';
import { carried, holdersAbout } from '../model/carried';
import type { Laying } from '../model/floor-plan';
import {
  eastOrSouth,
  type Found,
  FOUND_NONE,
  foundOf,
  isCrossedRow,
  isOpenedRow,
  isPortalRow,
  placeOf,
  wallKey,
} from '../model/found';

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

/** A door's wall alone: an open door hands over its leaf too, which moves. */
const wallOf = (door: DoorWall): DoorWall =>
  pick(door, 'n', 'x', 'y', 'isEast');

/**
 * What the page's player has seen, kept by `Keeping`: one record a room or a
 * shut wall, so a floor reads back alone and a re-planted world, its seed
 * another, starts blank. Another maze picked for the same world keeps the map as
 * `carried` has it. What a wall is — door or wall — is the maze's to say, so it
 * is never kept; that a portal was found is the player's, so it is, as a record
 * of its own. Sights are held in memory as they arrive and written behind; a
 * browser that keeps nothing leaves the map remembering for the page's life
 * alone, which `remembers` says. The map goes blank when its player leaves the
 * page; one who signs in keeps what was walked signed out.
 */
export type Atlas = {
  /** Floor `n` as seen so far, asked for on the first call; empty until read. */
  floor: (n: number) => Known;
  /** Resolves once `floor` has all the browser keeps of floor `n`. */
  read: (n: number) => Promise<void>;
  /**
   * Brings into floor `n` what is kept of it from before its maze, once the walls
   * about all of that are laid. Whether none is left to bring.
   */
  carry: (n: number, isLaid: Laying['isLaid']) => boolean;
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
const packedSchema = z.object({ seen: z.array(SEEN) });

type Floor = {
  rooms: Map<string, Cell>;
  walls: Map<string, DoorWall>;
  opened: Set<string>;
  portals: Set<string>;
  crossed: Set<string>;
  walked: Set<string>;
};

/** A map made in a maze before, and the rooms it takes walls by that are not known to be laid. */
type Outdated = { was: Found; toLay: DoorWall[] };

/**
 * What the records of a world's map go by: in the maze as it stands, then in
 * each it had before.
 */
export type MapNames = readonly [now: string, ...before: string[]];

/** The map of a world whose maze is `plan`, as `keeping` keeps it. */
export function openAtlas(
  names: MapNames,
  plan: Walls & Doors,
  keeping: Keeping,
): Atlas {
  const [world] = names;
  const floors = new Map<number, Floor>();
  const outdated = new Map<number, Outdated>();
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
    if (event !== 'left') return;
    floors.clear();
    outdated.clear();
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
      fresh.push(row(wall, eastOrSouth(wall)));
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
      mark(floor.opened, wallKey(door), door, `${eastOrSouth(door)}-opened`);
    }
    for (const portal of portals) {
      mark(
        floor.portals,
        wallKey(portal),
        portal,
        `${eastOrSouth(portal)}-portal`,
      );
    }
    for (const way of crossed) {
      mark(floor.crossed, wallKey(way), way, `${eastOrSouth(way)}-crossed`);
    }
    for (const room of walked) {
      mark(floor.walked, placeOf(room), room, 'walked');
    }
    return fresh;
  };

  const takeKept = async (n: number): Promise<void> => {
    const floor = floorOf(n);
    const [rows = [], ...older] = await Promise.all(
      names.map(async (name) => keeping.floor(name, n)),
    );
    // Read for a player who has left the page meanwhile.
    if (floors.get(n) !== floor) return;
    known(n, foundOf(n, rows));
    const was = foundOf(n, older.flat());
    if (was.walked.every((room) => floor.walked.has(placeOf(room)))) return;
    outdated.set(n, { was, toLay: holdersAbout(was) });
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
    carry: (n, isLaid) => {
      const old = outdated.get(n);
      if (old === undefined) return true;
      const { was, toLay } = old;
      // One not laid is asked for, and only one at a time, ahead of whoever walks on.
      for (let wall = toLay.at(-1); wall !== undefined; wall = toLay.at(-1)) {
        if (!isLaid(wall)) return false;
        toLay.pop();
      }
      outdated.delete(n);
      take(n, carried(plan, was));
      return true;
    },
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
      const { seen: rows } = packedSchema.parse(await unpack(packed));
      await assertKept();
      await keeping.see(rows);
      // So that each floor is read again, what was carried here with it.
      reads.clear();
      const count = (kind: (what: Seen['what']) => boolean): number =>
        rows.filter(({ what }) => kind(what)).length;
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
