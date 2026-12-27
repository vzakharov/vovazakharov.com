/**
 * Lays the maze off the page's own thread: answers each square of rooms it is
 * asked for with the kinds of its walls, in the order asked.
 */
import { asError } from '@/kernel/shared/lib/error-class';

import { maze, wallsToTell } from '@/cube/entities/world';

import type { SquareAsked, SquareLaid } from './maze-ahead-protocol';

addEventListener(
  'message',
  ({ data: { n, at, ...world } }: MessageEvent<SquareAsked>) => {
    try {
      const kinds = wallsToTell(maze(world), { n, at });
      const laid: SquareLaid = { n, at, kinds };
      postMessage(laid, { transfer: [kinds.buffer] });
    } catch (error) {
      // A throw in a worker says nothing of the square asked for, so it is posted.
      const laid: SquareLaid = { n, at, failed: asError(error).message };
      postMessage(laid);
    }
  },
);
