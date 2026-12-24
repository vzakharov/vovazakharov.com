import type {
  DurableObjectNamespace,
  Response as WorkerResponse,
} from '@cloudflare/workers-types/index.ts';
<<<<<<< HEAD
=======

import { SECRET } from '@/backend/shared/auth';
import { socketRefusal } from '@/backend/shared/http';
import { logger, rayOf } from '@/backend/shared/log';
>>>>>>> origin/main

import { PRESENCE_SOCKET } from '@/cube/shared/backend-protocol';

import { durableAccounts } from '@/cube-backend/entities/account';

import {
  CUBE_SECRET,
  ledgerOf,
  PREVIEW,
  resetsIn,
  retiresIn,
  worldOf,
} from '../live/asked';
import { answer, ORIGINS } from './answer';

/** The Worker's bindings: `wrangler.jsonc` and the deploy's secret. */
type Env = {
  LIVE: DurableObjectNamespace;
  ACCOUNT: DurableObjectNamespace;
  CUBE_SECRET: string;
  WORLD?: string;
};

export const worker = {
  fetch: async (
    request: Request,
    env: Env,
  ): Promise<Response | WorkerResponse> => {
    if (new URL(request.url).pathname === PRESENCE_SOCKET.path) {
<<<<<<< HEAD
      if (!ORIGINS.has(request.headers.get('Origin') ?? ''))
        return new Response(null, { status: 403 });
      if (
        request.method !== 'GET' ||
        request.headers.get('Upgrade')?.toLowerCase() !== 'websocket'
      )
        return new Response(null, { status: 426 });
      return worldOf(env.LIVE).fetch(request.url, {
=======
      const status = socketRefusal(request, ORIGINS);
      if (status !== undefined) return new Response(null, { status });
      return env.LIVE.getByName('cube').fetch(request.url, {
>>>>>>> origin/main
        headers: [...request.headers],
      });
    }
    const ray = rayOf(request);
    return answer(request, {
<<<<<<< HEAD
      secret: CUBE_SECRET.parse(env.CUBE_SECRET),
=======
      // Checked, because an absent secret would key every ID with the text
      // "undefined", which anyone can guess.
      secret: SECRET.parse(env.CUBE_SECRET),
>>>>>>> origin/main
      ask: durableAccounts(env.ACCOUNT, ray),
      ledger: ledgerOf(env.LIVE, ray),
      retire: retiresIn(env.LIVE, ray),
      reset: env.WORLD === PREVIEW ? resetsIn(env.LIVE, ray) : null,
      now: new Date(),
      log: logger(console, { ray }),
    });
  },
};
