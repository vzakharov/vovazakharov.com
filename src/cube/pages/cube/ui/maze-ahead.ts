import { pick } from '@/kernel/shared/lib/collections';

import { workerFailure } from '@/cube/shared/lib/worker-failure';
import {
  type GridSquare,
  maze,
  planted,
  type Room,
  roomKey,
  type Setting,
  squareHolding,
  squareKey,
  squaresLedTo,
} from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import { heldRooms, tellHeld } from '../lib/room-held';
import { roomsNext } from '../lib/rooms-about';
import { squaresAbout } from '../lib/squares-about';
import type { LaidAhead, SquareAsked, ViewAsked } from './maze-ahead-protocol';

const rolled = maze(planted);

/**
 * The page's one worker that lays and furnishes, started at the first thing
 * wanted: a page left open past the next deploy has all its scripts by then.
 * Null once it has failed, the page then doing both as it needs them.
 */
let layer: Worker | null | undefined;

/** What is asked for and not answered yet, by its key, each with what waits for it. */
const awaited = new Map<string, PromiseWithResolvers<void>>();

function settle(key: string): void {
  awaited.get(key)?.resolve();
  awaited.delete(key);
}

/** The key of the view from `seat`, which is no square's. */
const viewKey = (seat: Room): string => `from ${roomKey(seat)}`;

/** Gives the worker up, which costs the page smoothness and no answer. */
function giveUp(why: string): void {
  reportError(new Error(`maze ahead: ${why}`));
  layer?.terminate();
  layer = null;
  for (const { resolve } of awaited.values()) resolve();
  awaited.clear();
}

function begun(): Worker {
  const worker = new Worker(new URL('maze-ahead-worker.ts', import.meta.url), {
    type: 'module',
  });
  worker.addEventListener('error', (event) => {
    giveUp(workerFailure(event));
  });
  worker.addEventListener('message', ({ data }: MessageEvent<LaidAhead>) => {
    if ('failed' in data) {
      giveUp(data.failed);
    } else if ('held' in data) {
      for (const held of data.held) tellHeld(held);
      settle(viewKey(data.seat));
    } else {
      rolled.tell(data, data.kinds);
      settle(squareKey(data));
    }
  });
  return worker;
}

/** Asks the worker the question of `key`, once until it is answered; resolves then, or as soon as there is no worker. */
async function answered(
  key: string,
  question: () => SquareAsked | ViewAsked,
): Promise<void> {
  if (layer === null) return;
  const asked = awaited.get(key);
  if (asked !== undefined) return asked.promise;
  const wanted = Promise.withResolvers<void>();
  awaited.set(key, wanted);
  layer ??= begun();
  layer.postMessage(question(), []);
  return wanted.promise;
}

/** What resolves once `square` is laid, having it laid; null where it is, or is left to the page. */
const laying = (square: GridSquare): Promise<void> | null =>
  layer === null || rolled.isTold(square)
    ? null
    : answered(squareKey(square), () => ({
        ...pick(square, 'n', 'at'),
        ...pick(planted, 'seed', 'maze'),
      }));

/**
 * Has the planted maze laid about `rooms`, and past their portals as they lead
 * at `epochMs`, in a worker, ahead of who walks there. Resolves once all of it
 * is; what is asked of the maze before then is worked out on the spot, at the
 * cost of frames, and is the same.
 */
export async function layAhead(
  rooms: Iterable<Room>,
  epochMs: number,
): Promise<void> {
  const squares = squaresAbout(rooms, (square) =>
    squaresLedTo(rolled, square, epochMs),
  );
  await Promise.all(squares.map(async (square) => laying(square)));
}

/**
 * Has the rooms an eye in `seat` sees furnished in the worker, after all that
 * is asked of it already. Resolves once they are; a room drawn before then is
 * furnished on the spot, at the cost of frames, and is the same.
 */
const furnishAhead = async (seat: Room): Promise<void> =>
  answered(viewKey(seat), () => ({ seat, known: heldRooms() }));

/** `layAhead` about `seat`, then `furnishAhead` from it: what building the view from there takes. */
export async function readyAhead(seat: Room, epochMs: number): Promise<void> {
  await layAhead([seat], epochMs);
  await furnishAhead(seat);
}

/** `furnishAhead` from each room a body in `room`, its hole in `hole`, may be in next. */
export async function furnishRound({ room, hole }: Setting): Promise<void> {
  const seats = roomsNext(plantedWalls, room, hole);
  await Promise.all(seats.map(async (seat) => furnishAhead(seat)));
}

/** Whether the walls about `room` cost nothing to ask for. Has them laid if not. */
export const isLaid = (room: Room): boolean =>
  laying(squareHolding(room)) === null;
