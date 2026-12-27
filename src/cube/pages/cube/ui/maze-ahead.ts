import { pick } from '@/kernel/shared/lib/collections';

import {
  type GridSquare,
  maze,
  planted,
  type Room,
  squareHolding,
  squareKey,
  squaresLedTo,
} from '@/cube/entities/world';

import { squaresAbout } from '../lib/squares-about';
import type { SquareAsked, SquareLaid } from './maze-ahead-protocol';

const rolled = maze(planted);

/**
 * The page's one laying worker, started at the first square wanted: a page
 * left open past the next deploy has all its scripts by then. Null once it has
 * failed, the page then laying what it needs as it needs it.
 */
let layer: Worker | null | undefined;

/** The squares asked for and not laid yet, each with what waits for it. */
const awaited = new Map<string, PromiseWithResolvers<void>>();

function settle(square: GridSquare): void {
  const key = squareKey(square);
  awaited.get(key)?.resolve();
  awaited.delete(key);
}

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
  worker.addEventListener('error', ({ message }) => {
    giveUp(message);
  });
  worker.addEventListener('message', ({ data }: MessageEvent<SquareLaid>) => {
    if ('failed' in data) {
      giveUp(data.failed);
      return;
    }
    rolled.tell(data, data.kinds);
    settle(data);
  });
  return worker;
}

/** What resolves once `square` is laid, having it laid; null where it is, or is left to the page. */
function laying(square: GridSquare): Promise<void> | null {
  if (layer === null || rolled.isTold(square)) return null;
  const key = squareKey(square);
  const asked = awaited.get(key);
  if (asked !== undefined) return asked.promise;
  const wanted = Promise.withResolvers<void>();
  awaited.set(key, wanted);
  const question: SquareAsked = {
    ...pick(square, 'n', 'at'),
    ...pick(planted, 'seed', 'maze'),
  };
  layer ??= begun();
  layer.postMessage(question, []);
  return wanted.promise;
}

/**
 * Has the planted maze laid about `rooms`, and past their portals as they lead
 * at `epochMs`, in a worker ahead of who walks there: working a wall out where
 * nothing of a floor is laid takes longer than a frame. Resolves once all of
 * it is; what is asked of the maze before then is worked out on the spot, and
 * is the same.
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

/** Whether the walls about `room` cost nothing to ask for. Has them laid if not. */
export const isLaid = (room: Room): boolean =>
  laying(squareHolding(room)) === null;
