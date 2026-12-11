import type { DurableObjectNamespace } from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import { googleKeys } from '@/cube-backend/shared/google';
import { durableAccounts } from '@/cube-backend/entities/account';

import { answer } from './answer';

/** The Worker's bindings: `wrangler.jsonc` and the deploy's secret. */
type Env = { ACCOUNT: DurableObjectNamespace; CUBE_SECRET: string };

/**
 * S as the deploy put it. Checked, because an absent secret would key every
 * ID with the text "undefined", which anyone can guess.
 */
const SECRET = z.string().min(32);

const keys = googleKeys();

export const worker = {
  fetch: async (request: Request, env: Env): Promise<Response> =>
    answer(request, {
      secret: SECRET.parse(env.CUBE_SECRET),
      keys,
      ask: durableAccounts(env.ACCOUNT),
      now: new Date(),
    }),
};
