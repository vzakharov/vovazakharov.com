import type * as CF from '@cloudflare/workers-types';

import { bearerOf, opens } from '@/backend/shared/auth';
import { answering, RefusedError } from '@/backend/shared/http';

import type { LeaseEnv } from '@/rental/app/live';

type Env = LeaseEnv & {
  LEASES: CF.DurableObjectNamespace;
};

/** Lets the launcher, and no one else, through to the lease of its own rental. */
export const worker = {
  fetch: answering(async (request: CF.Request, env: Env) => {
    if (new URL(request.url).pathname !== '/lease')
      throw new RefusedError(404, 'Not found');
    if (!opens(bearerOf(request), env.LAUNCH_TOKEN))
      throw new RefusedError(403, 'Forbidden');
    return env.LEASES.getByName(env.RENTAL_LABEL ?? '').fetch(request);
  }),
};
