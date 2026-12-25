import type {
  DurableObjectNamespace,
  Response as WorkerResponse,
} from '@cloudflare/workers-types/index.ts';

import { SECRET } from '@/backend/shared/auth';
import { socketRefusal } from '@/backend/shared/http';
import { logger, rayOf } from '@/backend/shared/log';

import { PRESENCE_SOCKET } from '@/cube/shared/backend-protocol';

import { durableAccounts } from '@/cube-backend/entities/account';

<<<<<<< HEAD
import {
  drawnIn,
  ledgerOf,
  PREVIEW,
  resetsIn,
  retiresIn,
  worldOf,
} from '../live/asked';
=======
import { forgetsIn, ledgerOf, PREVIEW, resetsIn, worldOf } from '../live/asked';
>>>>>>> origin/claude/cube-player-traces-8EhGS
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
      secret: SECRET.parse(env.CUBE_SECRET),
      ask: durableAccounts(env.ACCOUNT, ray),
      ledger: ledgerOf(env.LIVE, ray),
<<<<<<< HEAD
      drawn: drawnIn(env.LIVE, ray),
      retire: retiresIn(env.LIVE, ray),
=======
      forget: forgetsIn(env.LIVE, ray),
>>>>>>> origin/claude/cube-player-traces-8EhGS
      reset: env.WORLD === PREVIEW ? resetsIn(env.LIVE, ray) : null,
      now: new Date(),
      log: logger(console, { ray }),
    });
  },
};
