import type { DurableObjectNamespace } from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import { logger, rayOf } from '@/cube-backend/shared/log';
import { durableAccounts } from '@/cube-backend/entities/account';

import { answer } from './answer';

/** The Worker's bindings: `wrangler.jsonc` and the deploy's secret. */
type Env = { ACCOUNT: DurableObjectNamespace; CUBE_SECRET: string };

/**
 * S as the deploy put it. Checked, because an absent secret would key every
 * ID with the text "undefined", which anyone can guess.
 */
const SECRET = z.string().min(32);

export const worker = {
  fetch: async (request: Request, env: Env): Promise<Response> => {
    const ray = rayOf(request);
    return answer(request, {
      secret: SECRET.parse(env.CUBE_SECRET),
      ask: durableAccounts(env.ACCOUNT, ray),
      now: new Date(),
      log: logger(console, { ray }),
    });
  },
};
