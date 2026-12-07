/**
 * The portal search's worker: answers each room it is sent with the portal
 * door within reach of it, or null, in the order sent. A seed's maze is
 * rolled once, so its portals' memo carries from one room to the next.
 */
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
    const failed = error instanceof Error ? error.message : String(error);
    reply({ room, failed });
  }
});
