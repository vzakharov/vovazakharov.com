import type { DurableObjectNamespace } from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import { BYTES_32 } from '@/cube/shared/backend-protocol';

import { rayHeaders } from '@/cube-backend/shared/log';

/** Where the world's object is told of the keys retired. */
export const RETIRED_PATH = '/retired';

/** The marks of the cube keys whose sessions are good no more. */
export const RETIRED_MARKS = z.array(BYTES_32);

/**
 * Has the world of `namespace` end every session opened with a key of one of
 * `marks`, on behalf of the request Cloudflare gave `ray`.
 */
export const retiresIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (marks: readonly string[]): Promise<void> => {
    const response = await namespace
      .getByName('cube')
      .fetch(`https://cube${RETIRED_PATH}`, {
        method: 'POST',
        headers: rayHeaders(ray),
        body: JSON.stringify(marks),
      });
    if (!response.ok) throw new Error(`The world answered ${response.status}`);
  };
