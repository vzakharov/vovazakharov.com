import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { pack, unpack } from '@/cube/shared/console';
import { type Keeping, SEEN, type Seen } from '@/cube/shared/keeping';
import {
  type Cell,
  type DoorWall,
  type Room,
  stepped,
  STEPS,
  wallAcross,
} from '@/cube/entities/world';

import type { Sighting } from '../../sight';
import {
  eastOrSouth,
  type Found,
  FOUND_NONE,
  foundOf,
  partOf,
  placeOf,
  sideKey,
} from '../model/found';

/**
 * What a floor's map holds, by key: the rooms seen, and which of them were stood
 * in; the sides of rooms looked at; and of the doors at these, those the player
 * opened, and those a line of sight went through while they were held open.
 */
export type Known = {
  rooms: ReadonlyMap<string, Cell>;
  sides: ReadonlyMap<string, DoorWall>;
  opened: ReadonlySet<string>;
  crossed: ReadonlySet<string>;
  walked: ReadonlySet<string>;
};

/** A door's wall alone: an open door hands over its leaf too, which moves. */
const wallOf = (door: DoorWall): DoorWall =>
  pick(door, 'n', 'x', 'y', 'isEast');

/**
 * What the page's player has seen, kept by `Keeping`: one record a room, a side
 * of one looked at or a door gone through, so a floor reads back alone and a
 * re-planted world, its seed another, starts blank. What stands at a side —
 * nothing, a wall, a door or a portal — is the maze's to say, so it is never
 * kept, and a map outlives the maze it was walked in. Sights are held in memory
 * as they arrive and written behind; a browser that keeps nothing leaves the map
 * remembering for the page's life alone, which `remembers` says. The map goes
 * blank when its player leaves the page; one who signs in keeps what was walked
 * signed out.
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
type Imported = Record<keyof Found, number>;

/** What `export` packs: every world's map, by the name of its section. */
const packedSchema = z.object({ seen: z.array(SEEN) });

type Floor = {
  rooms: Map<string, Cell>;
  sides: Map<string, DoorWall>;
  opened: Set<string>;
  crossed: Set<string>;
  walked: Set<string>;
};

/** What a world's records go by: its name, and any other they are found under besides. */
export type WorldNames = readonly [world: string, ...besides: string[]];

/** The map of the world of `names`, as `keeping` keeps it. */
export function openAtlas(names: WorldNames, keeping: Keeping): Atlas {
  const [world] = names;
  const floors = new Map<number, Floor>();
  const reads = new Map<number, Promise<void>>();
  let remembers = true;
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
      sides: new Map(),
      opened: new Set(),
      crossed: new Set(),
      walked: new Set(),
    };
    floors.set(n, known);
    return known;
  };

  /**
   * Takes a look into floor `n`, yielding the rows it did not hold. A room
   * walked is a room seen, and a door opened or gone through a side looked at, as
   * is what lies between two rooms walked: the player has stood by it twice.
   */
  const known = (
    n: number,
    { rooms, sides, opened, crossed, walked }: Found,
  ): Seen[] => {
    const floor = floorOf(n);
    const fresh: Seen[] = [];
    /** Puts `value` into `held` by `key`, and a row for it with what is fresh, but where it is there. */
    const hold = <Value extends Cell>(
      held: Map<string, Value> | Set<string>,
      key: string,
      value: Value,
      what: Seen['what'],
    ): void => {
      if (held.has(key)) return;
      if (held instanceof Set) held.add(key);
      else held.set(key, value);
      const [x, y] = [String(value.x), String(value.y)];
      fresh.push({ world, n, x, y, what });
    };
    const look = (side: DoorWall): void => {
      hold(floor.sides, sideKey(side), side, eastOrSouth(side));
    };
    for (const room of [...rooms, ...walked]) {
      hold(floor.rooms, placeOf(room), room, 'room');
    }
    for (const side of [...sides, ...opened, ...crossed]) look(side);
    for (const as of ['opened', 'crossed'] as const) {
      for (const door of { opened, crossed }[as]) {
        hold(floor[as], sideKey(door), door, `${eastOrSouth(door)}-${as}`);
      }
    }
    for (const room of walked) {
      if (floor.walked.has(placeOf(room))) continue;
      hold(floor.walked, placeOf(room), room, 'walked');
      for (const step of STEPS) {
        const next = placeOf(stepped(room, step));
        if (floor.walked.has(next)) look(wallAcross(room, step));
      }
    }
    return fresh;
  };

  const takeKept = async (n: number): Promise<void> => {
    const floor = floorOf(n);
    const rows = await Promise.all(
      names.map(async (name) => keeping.floor(name, n)),
    );
    // Read for a player who has left the page meanwhile.
    if (floors.get(n) === floor) known(n, foundOf(n, rows.flat()));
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
    walk: (stood) => {
      take(stood.n, { ...FOUND_NONE, walked: [pick(stood, 'n', 'x', 'y')] });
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
      // So that each floor is read again, with what has just come in.
      reads.clear();
      const count = (part: keyof Found): number =>
        rows.filter(({ what }) => partOf(what) === part).length;
      return {
        rooms: count('rooms'),
        sides: count('sides'),
        opened: count('opened'),
        crossed: count('crossed'),
        walked: count('walked'),
      };
    },
  };
}
