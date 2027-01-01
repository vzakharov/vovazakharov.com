import type * as CF from '@cloudflare/workers-types';

import { bearerOf, opens } from '@/backend/shared/auth';
import { answering, RefusedError } from '@/backend/shared/http';

import { labelAsked, type LauncherEnv } from '@/rental/shared/lease';

type Env = LauncherEnv & {
  LEASES: CF.DurableObjectNamespace;
};

/** Lets a launcher, and no one else, through to the lease of the rental it names. */
export const worker = {
  fetch: answering(async (request: CF.Request, env: Env) => {
    const label = labelAsked(request.url);
    if (label === undefined) throw new RefusedError(404, 'Not found');
    if (!opens(bearerOf(request), env.LAUNCH_TOKEN))
      throw new RefusedError(403, 'Forbidden');
    return env.LEASES.getByName(label).fetch(request);
  }),
};
