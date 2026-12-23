import type {
  DurableObjectNamespace,
  Response as WorkerResponse,
} from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import { PRESENCE_SOCKET } from '@/cube/shared/backend-protocol';

import { logger, rayOf } from '@/cube-backend/shared/log';
import { durableAccounts } from '@/cube-backend/entities/account';

import { ledgerOf, PREVIEW, resetsIn, retiresIn } from '../live/asked';
import { answer, ORIGINS } from './answer';

/** The Worker's bindings: `wrangler.jsonc` and the deploy's secret. */
type Env = {
  LIVE: DurableObjectNamespace;
  ACCOUNT: DurableObjectNamespace;
  CUBE_SECRET: string;
  WORLD?: string;
};

/**
 * S as the deploy put it. Checked, because an absent secret would key every
 * ID with the text "undefined", which anyone can guess.
 */
const SECRET = z.string().min(32);

export const worker = {
  fetch: async (
    request: Request,
    env: Env,
  ): Promise<Response | WorkerResponse> => {
    if (new URL(request.url).pathname === PRESENCE_SOCKET.path) {
      if (!ORIGINS.has(request.headers.get('Origin') ?? ''))
        return new Response(null, { status: 403 });
      if (
        request.method !== 'GET' ||
        request.headers.get('Upgrade')?.toLowerCase() !== 'websocket'
      )
        return new Response(null, { status: 426 });
      return env.LIVE.getByName('cube').fetch(request.url, {
        headers: [...request.headers],
      });
    }
    const ray = rayOf(request);
    return answer(request, {
      secret: SECRET.parse(env.CUBE_SECRET),
      ask: durableAccounts(env.ACCOUNT, ray),
      ledger: ledgerOf(env.LIVE, ray),
      retire: retiresIn(env.LIVE, ray),
      reset: env.WORLD === PREVIEW ? resetsIn(env.LIVE, ray) : null,
      now: new Date(),
      log: logger(console, { ray }),
    });
  },
};
