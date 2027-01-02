import type {
  DurableObjectNamespace,
  Response as WorkerResponse,
} from '@cloudflare/workers-types/index.ts';

import { secretSchema } from '@/backend/shared/auth';
import { socketRefusal } from '@/backend/shared/http';
import { logger, rayOf } from '@/backend/shared/log';

import { PRESENCE_SOCKET } from '@/cube/shared/backend-protocol';

import { durableAccounts } from '@/cube-backend/entities/account';

import {
  claimableIn,
  drawnIn,
  forgetsIn,
  grantsIn,
  ledgerOf,
  PREVIEW,
  resetsIn,
  showsIn,
  tendsIn,
  worldOf,
} from '../live/asked';
import { answer, ORIGINS } from './answer';

/** The Worker's bindings: `wrangler.jsonc` and the deploy's secrets. */
type Env = {
  LIVE: DurableObjectNamespace;
  ACCOUNT: DurableObjectNamespace;
  CUBE_SECRET: string;
  GOOGLE_CLIENT_SECRET?: string;
  WORLD?: string;
};

export const worker = {
  fetch: async (
    request: Request,
    env: Env,
  ): Promise<Response | WorkerResponse> => {
    if (new URL(request.url).pathname === PRESENCE_SOCKET.path) {
      const status = socketRefusal(request, ORIGINS);
      if (status !== undefined) return new Response(null, { status });
      return worldOf(env.LIVE).fetch(request.url, {
        headers: [...request.headers],
      });
    }
    const ray = rayOf(request);
    return answer(request, {
      // Checked, because an absent secret would key every ID with the text
      // "undefined", which anyone can guess.
      secret: secretSchema.parse(env.CUBE_SECRET),
      googleSecret: env.GOOGLE_CLIENT_SECRET ?? null,
      ask: durableAccounts(env.ACCOUNT, ray),
      ledger: ledgerOf(env.LIVE, ray),
      drawn: drawnIn(env.LIVE, ray),
      tend: tendsIn(env.LIVE, ray),
      claimable: claimableIn(env.LIVE, ray),
      grant: grantsIn(env.LIVE, ray),
      shown: showsIn(env.LIVE, ray),
      forget: forgetsIn(env.LIVE, ray),
      reset: env.WORLD === PREVIEW ? resetsIn(env.LIVE, ray) : null,
      now: new Date(),
      log: logger(console, { ray }),
    });
  },
};
