import type * as CF from '@cloudflare/workers-types';

import { FLIGHT_SIGNAL } from '@/island/shared/flight-protocol';

import type { RoomEnv } from '@/island-backend/entities/room';

declare const Response: typeof CF.Response;

type Env = RoomEnv & { ROOM: CF.DurableObjectNamespace };

export const worker = {
  async fetch(request: CF.Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname === '/lease') {
      if (
        env.LAUNCH_TOKEN === undefined ||
        env.LAUNCH_TOKEN.length < 32 ||
        request.headers.get('Authorization') !== `Bearer ${env.LAUNCH_TOKEN}`
      )
        return new Response('Forbidden', { status: 403 });
      return env.ROOM.get(env.ROOM.idFromName('island')).fetch(request);
    }
    const reserve = url.pathname === '/reserve' && request.method === 'POST';
    const signal =
      url.pathname === FLIGHT_SIGNAL.path &&
      request.headers.get('Upgrade') === 'websocket';
    if (!reserve && !signal) return new Response('Not found', { status: 404 });
    if (request.headers.get('Origin') !== url.origin)
      return new Response('Forbidden', { status: 403 });
    return env.ROOM.get(env.ROOM.idFromName('island')).fetch(request);
  },
};
