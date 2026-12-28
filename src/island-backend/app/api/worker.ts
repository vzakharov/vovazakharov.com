import type * as CF from '@cloudflare/workers-types';

import { bearerOf, opens } from '@/backend/shared/auth';
import { answering, RefusedError, socketRefusal } from '@/backend/shared/http';

import { FLIGHT_SIGNAL } from '@/island/shared/flight-protocol';

import type { RoomEnv } from '@/island-backend/entities/room';

type Env = RoomEnv & { ROOM: CF.DurableObjectNamespace };

/** Lets a request through to the room if its path and caller are ones the room answers. */
export const worker = {
  fetch: answering(async (request: CF.Request, env: Env) => {
    const { pathname, origin } = new URL(request.url);
    if (pathname === '/lease') {
      if (!opens(bearerOf(request), env.LAUNCH_TOKEN))
        throw new RefusedError(403, 'Forbidden');
    } else if (pathname === FLIGHT_SIGNAL.path) {
      const status = socketRefusal(request, new Set([origin]));
      if (status !== undefined) throw new RefusedError(status, 'Forbidden');
    } else if (pathname === '/reserve' && request.method === 'POST') {
      if (request.headers.get('Origin') !== origin)
        throw new RefusedError(403, 'Forbidden');
    } else throw new RefusedError(404, 'Not found');
    return env.ROOM.getByName('island').fetch(request);
  }),
};
