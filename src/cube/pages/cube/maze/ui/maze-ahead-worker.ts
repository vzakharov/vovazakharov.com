/**
 * Works out what the page is about to show off the page's own thread, in the
 * order asked: the kinds of a square of rooms' walls, or what the rooms seen
 * from one hold.
 */
<<<<<<< HEAD
import { answerWith } from '@/cube/shared/web-worker';
import { maze, roomKey, sight, wallsToTell } from '@/cube/entities/world';
=======
import { asError } from '@/kernel/shared/lib/error-class';

import {
  furnishedRooms,
  maze,
  roomKey,
  sight,
  wallsToTell,
} from '@/cube/entities/world';
>>>>>>> origin/main
import { plantedWalls } from '@/cube/features/player';

import { FAR, poseIn } from '../../lens';
import { heldIn } from '../lib/room-held';
import { throughHoles } from '../lib/rooms-about';
import { plantedWelcome } from '../lib/welcome';
import type {
  LaidAhead,
  MazeAhead,
  SquareAsked,
  ViewAsked,
} from './maze-ahead-protocol';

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

answerWith<MazeAhead>(async (asked) => {
  const answer = 'seat' in asked ? await viewHeld(asked) : squareLaid(asked);
  return { answer, transfer: 'kinds' in answer ? [answer.kinds.buffer] : [] };
});
