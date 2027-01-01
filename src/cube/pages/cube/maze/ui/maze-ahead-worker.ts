/**
 * Works out what the page is about to show off the page's own thread, in the
 * order asked: the kinds of a square of rooms' walls, or which rooms are seen
 * from one and what they hold.
 */
import { answerWith } from '@/cube/shared/web-worker';
import {
  furnishedRooms,
  maze,
  roomKey,
  squareToTell,
} from '@/cube/entities/world';

import { heldIn } from '../lib/room-held';
import { viewFrom } from '../lib/room-seen';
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
  const told = squareToTell(rolled, { n, at });
  // `viewHeld` reads this thread's maze, and `kinds` leaves with the answer.
  rolled.tell({ n, at }, { ...told, kinds: new Uint8Array(told.kinds) });
  return { n, at, ...told };
}

async function viewHeld({ seat, known }: ViewAsked): Promise<LaidAhead> {
  const seen = viewFrom(seat);
  const { view, holeOf } = await throughHoles(seen, seat.n);
  const welcome = await plantedWelcome();
  const has = new Set(known);
  const held = furnishedRooms(view)
    .filter((room) => !has.has(roomKey(room)))
    .map((room) => heldIn(room, holeOf, welcome));
  return { seat, seen, held };
}

answerWith<MazeAhead>(async (asked) => {
  const answer = 'seat' in asked ? await viewHeld(asked) : squareLaid(asked);
  return { answer, transfer: 'kinds' in answer ? [answer.kinds.buffer] : [] };
});
