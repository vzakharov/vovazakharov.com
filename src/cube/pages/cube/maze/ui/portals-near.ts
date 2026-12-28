import { z } from 'zod';

import { asError } from '@/kernel/shared/lib/error-class';

import { answer, committed, openKept } from '@/scene/shared/lib/indexed-db';

import { workerFailure } from '@/cube/shared/lib/worker-failure';
import {
  type DoorWall,
  maze,
  type Room,
  roomKey,
  type Sown,
} from '@/cube/entities/world';
import type { PortalsNear } from '@/cube/features/happenings';

import type { NearAnswer, NearAsked } from './portals-near-protocol';

const DATABASE = 'cube-portals-near';
const NEAR = 'near';

const bigintSchema = z.string().regex(/^-?\d+$/u);

const rowSchema = z.object({
  world: z.string(),
  reach: z.number().int(),
  n: z.number().int(),
  x: bigintSchema,
  y: bigintSchema,
  wall: z
    .object({ x: bigintSchema, y: bigintSchema, isEast: z.boolean() })
    .nullable(),
});

type Row = z.infer<typeof rowSchema>;
type KeptWall = NonNullable<Row['wall']>;

/** A room's or a wall's place on its floor, as kept. */
const keptPlace = ({ x, y }: Room) => ({
  x: String(x),
  y: String(y),
});

const keptWall = ({ isEast, ...place }: DoorWall): KeptWall => ({
  ...keptPlace(place),
  isEast,
});

/** `wall` as kept, back on `room`'s floor. */
const wallIn = ({ n }: Room, { x, y, isEast }: KeptWall): DoorWall => ({
  n,
  x: BigInt(x),
  y: BigInt(y),
  isEast,
});

/** The search for portals near rooms, and its end. */
type NearSearch = { near: PortalsNear; dispose: () => void };

let searcher: Worker | null = null;

/**
 * The page's one search worker, started at the first call: a page left open
 * past the next deploy has all its scripts by then, and never asks for one the
 * deploy took away.
 */
const theSearcher = (): Worker =>
  (searcher ??= new Worker(new URL('portals-near-worker.ts', import.meta.url), {
    type: 'module',
  }));

/**
 * The portal door within `reach` of each room `near` is asked about: from
 * memory, else from the browser's IndexedDB under `[world, reach, n, x, y]`,
 * `world` kept as its maze's number and `portalLaw` together, else searched for
 * in a worker and kept — so one browser searches around a room once, and
 * another world, maze or law starts blank. A room is unknown until its answer is
 * in. A browser that keeps nothing searches again on each page load; `onError`
 * hears a search that failed.
 */
export function openPortalsNear(
  { seed, maze: pick }: Sown,
  reach: number,
  onError: (error: Error) => void,
): NearSearch {
  const world = { seed, maze: pick };
  /** The maze's law, which the worker tells: reading it off takes longer than a frame. */
  const law = Promise.withResolvers<string>();
  /** What the answers hold for. */
  const lawful = async (): Promise<string> =>
    `${maze(world).number} ${await law.promise}`;
  const known = new Map<string, DoorWall | null>();
  const begun = new Set<string>();
  const worker = theSearcher();
  /** This search's own way to the worker, which others ask too. */
  const { port1: asking, port2: asked } = new MessageChannel();
  let keeps = true;
  const database = openKept(DATABASE, (opened) => {
    opened.createObjectStore(NEAR, {
      keyPath: ['world', 'reach', 'n', 'x', 'y'],
    });
  }).then((opened) => {
    // A newer build asking to upgrade gets the database rather than waiting.
    opened?.addEventListener('versionchange', () => {
      opened.close();
    });
    return opened;
  });
  /** The database while the browser keeps one; the answers stay the same without. */
  const kept = async (): Promise<IDBDatabase | undefined> =>
    keeps ? database : undefined;
  const refused = (): void => {
    keeps = false;
  };

  const rowKey = async (room: Room) => {
    const { x, y } = keptPlace(room);
    return [await lawful(), reach, room.n, x, y];
  };

  const recall = async (room: Room): Promise<unknown> => {
    const opened = await kept();
    if (opened === undefined) return undefined;
    // Before the transaction, which closes at the first wait that is not its own.
    const key = await rowKey(room);
    const store = opened.transaction(NEAR, 'readonly').objectStore(NEAR);
    return answer<unknown>(store.get(key));
  };

  const keep = async (room: Room, wall: DoorWall | null): Promise<void> => {
    const opened = await kept();
    if (opened === undefined) return;
    const { n } = room;
    const row: Row = {
      world: await lawful(),
      reach,
      n,
      ...keptPlace(room),
      wall: wall === null ? null : keptWall(wall),
    };
    const store = opened.transaction(NEAR, 'readwrite').objectStore(NEAR);
    store.put(row);
    await committed(store.transaction);
  };

  const failed = (event: Event): void => {
    onError(new Error(`portal search: ${workerFailure(event)}`));
  };
  worker.addEventListener('error', failed);
  worker.postMessage(asked, [asked]);
  asking.addEventListener('message', (event: MessageEvent<NearAnswer>) => {
    const found = event.data;
    if ('failed' in found) {
      onError(new Error(`portal search: ${found.failed}`));
      return;
    }
    if ('law' in found) {
      law.resolve(found.law);
      return;
    }
    known.set(roomKey(found.room), found.wall);
    keep(found.room, found.wall).catch(refused);
  });
  asking.start();

  const ask = (question: NearAsked): void => {
    asking.postMessage(question, []);
  };
  ask({ ...world, room: null });

  const search = (room: Room): void => {
    ask({ ...world, room, reach });
  };

  const recalled = async (room: Room): Promise<void> => {
    // A browser refusing the read leaves the search to answer, as it would
    // for a room never searched.
    const raw = await recall(room).catch(refused);
    if (raw === undefined) {
      search(room);
      return;
    }
    const { wall } = rowSchema.parse(raw);
    known.set(roomKey(room), wall === null ? null : wallIn(room, wall));
  };

  return {
    near: (room) => {
      const key = roomKey(room);
      if (known.has(key)) return known.get(key);
      if (!begun.has(key)) {
        begun.add(key);
        recalled(room).catch((error: unknown) => {
          onError(asError(error));
        });
      }
      return known.get(key);
    },
    dispose: () => {
      worker.removeEventListener('error', failed);
      asking.close();
    },
  };
}
