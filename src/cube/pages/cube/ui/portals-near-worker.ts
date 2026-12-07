/**
 * The portal search's worker: answers each room it is sent with the portal
 * door within reach of it, or null, in the order sent. A seed's maze is
 * rolled once, so its portals' memo carries from one room to the next.
 */
import { asError } from '@/kernel/shared/lib/error-class';

import { maze, portalNear, type RolledMaze } from '@/cube/entities/world';

import type { NearAnswer, NearAsked } from './portals-near-protocol';

const mazes = new Map<string, RolledMaze>();

const reply = (answer: NearAnswer) => {
  postMessage(answer);
};

addEventListener('message', (event: MessageEvent<NearAsked>) => {
  const { seed, reach, room } = event.data;
  try {
    const rolled = mazes.get(seed) ?? maze(seed);
    mazes.set(seed, rolled);
    reply({ room, wall: portalNear(rolled, room, reach) });
  } catch (error) {
    // A throw in a worker reaches no listener of the page's, so it is posted.
    reply({ room, failed: asError(error).message });
  }
});
