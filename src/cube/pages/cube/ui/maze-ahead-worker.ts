/**
 * Works out what the page is about to show off the page's own thread, in the
 * order asked: the kinds of a square of rooms' walls, or what the rooms seen
 * from one hold.
 */
import { asError } from '@/kernel/shared/lib/error-class';

import {
  furnishedRooms,
  maze,
  roomKey,
  sight,
  wallsToTell,
} from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import { FAR } from '../lib/camera';
import { poseIn } from '../lib/eye-room';
import { heldIn } from '../lib/room-held';
import { throughHoles } from '../lib/rooms-about';
import { plantedWelcome } from '../lib/welcome';
import type { LaidAhead, SquareAsked, ViewAsked } from './maze-ahead-protocol';

function squareLaid({ n, at, ...world }: SquareAsked): LaidAhead {
  const rolled = maze(world);
  const kinds = wallsToTell(rolled, { n, at });
  // `viewHeld` reads this thread's maze, and `kinds` leaves with the answer.
  rolled.tell({ n, at }, new Uint8Array(kinds));
  return { n, at, kinds };
}

async function viewHeld({ seat, known }: ViewAsked): Promise<LaidAhead> {
  const { view, holeOf } = await throughHoles(
    sight(poseIn(seat), FAR, plantedWalls),
    seat.n,
  );
  const welcome = await plantedWelcome();
  const has = new Set(known);
  const held = furnishedRooms(view)
    .filter((room) => !has.has(roomKey(room)))
    .map((room) => heldIn(room, holeOf, welcome));
  return { seat, held };
}

/** Resolves once everything asked before is answered. */
let answered = Promise.resolve();

async function answer(asked: SquareAsked | ViewAsked): Promise<void> {
  try {
    const laid = 'seat' in asked ? await viewHeld(asked) : squareLaid(asked);
    const transfer = 'kinds' in laid ? [laid.kinds.buffer] : [];
    postMessage(laid, { transfer });
  } catch (error) {
    // A throw in a worker says nothing of what was asked, so it is posted.
    const failed: LaidAhead = { failed: asError(error).message };
    postMessage(failed);
  }
}

addEventListener(
  'message',
  ({ data }: MessageEvent<SquareAsked | ViewAsked>) => {
    answered = answered.then(async () => answer(data));
  },
);
