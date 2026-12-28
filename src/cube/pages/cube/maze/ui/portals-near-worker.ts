/**
 * The portal search's worker. It is sent a port by each that searches, and
 * answers what it is asked there in the order asked: for a room the portal door
 * within reach of it, or null, and for none where the maze stands its portals.
 */
import { asError } from '@/kernel/shared/lib/error-class';

import { maze, portalLaw, portalNear } from '@/cube/entities/world';

import type { NearAnswer, NearAsked } from './portals-near-protocol';

const answered = (asked: NearAsked): NearAnswer => {
  try {
    const rolled = maze(asked);
    if (asked.room === null) return { law: portalLaw(rolled) };
    const { room, reach } = asked;
    return { room, wall: portalNear(rolled, room, reach) };
  } catch (error) {
    // A throw in a worker reaches no listener of the page's, so it is posted.
    return { failed: asError(error).message };
  }
};

addEventListener('message', ({ data: port }: MessageEvent<MessagePort>) => {
  port.addEventListener('message', (event: MessageEvent<NearAsked>) => {
    port.postMessage(answered(event.data), []);
  });
  port.start();
});
