/**
 * The portal search's worker. It is sent a port by each that searches, and
 * answers each room it is asked about there with the portal door within reach
 * of it, or null, in the order asked.
 */
import { asError } from '@/kernel/shared/lib/error-class';

import { maze, portalNear } from '@/cube/entities/world';

import type { NearAnswer, NearAsked } from './portals-near-protocol';

const answered = ({ reach, room, ...world }: NearAsked): NearAnswer => {
  try {
    return { room, wall: portalNear(maze(world), room, reach) };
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
