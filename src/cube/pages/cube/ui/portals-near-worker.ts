/**
 * The portal search's worker. It is sent a port by each that searches, and
 * answers each room it is asked about there with the portal door within reach
 * of it, or null, in the order asked. A seed's maze is rolled once, so its
 * portals' memo carries from one room to the next.
 */
import { asError } from '@/kernel/shared/lib/error-class';

import { maze, portalNear, type RolledMaze } from '@/cube/entities/world';

import type { NearAnswer, NearAsked } from './portals-near-protocol';

const mazes = new Map<string, RolledMaze>();

const answered = ({ seed, reach, room }: NearAsked): NearAnswer => {
  try {
    const rolled = mazes.get(seed) ?? maze(seed);
    mazes.set(seed, rolled);
    return { room, wall: portalNear(rolled, room, reach) };
  } catch (error) {
    // A throw in a worker reaches no listener of the page's, so it is posted.
    return { room, failed: asError(error).message };
  }
};

addEventListener('message', ({ data: port }: MessageEvent<MessagePort>) => {
  port.addEventListener('message', (event: MessageEvent<NearAsked>) => {
    port.postMessage(answered(event.data), []);
  });
  port.start();
});
