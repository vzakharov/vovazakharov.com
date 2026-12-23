import type {
  DurableObjectNamespace,
  RequestInit,
  Response as WorkerResponse,
} from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import {
  BYTES_32,
  LEDGER_PATH,
  RESET_PATH,
} from '@/cube/shared/backend-protocol';

import { rayHeaders } from '@/cube-backend/shared/log';

/** What the Worker's `WORLD` is where the world is one to try things in. */
export const PREVIEW = 'preview';

/** Where the world's object is told of the keys retired. */
export const RETIRED_PATH = '/retired';

/** The marks of the cube keys whose sessions are good no more. */
export const RETIRED_MARKS = z.array(BYTES_32);

/** The answer of the one world of `namespace` at `path`; one it failed to give throws. */
async function asked(
  namespace: DurableObjectNamespace,
  path: string,
  init: RequestInit,
): Promise<WorkerResponse> {
  const response = await namespace
    .getByName('cube')
    .fetch(`https://cube${path}`, init);
  if (!response.ok) throw new Error(`The world answered ${response.status}`);
  return response;
}

/** The whole ledger of the world of `namespace`, as the JSON of `ENTRIES`. */
export const ledgerOf =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (): Promise<string> =>
    (await asked(namespace, LEDGER_PATH, { headers: rayHeaders(ray) })).text();

/**
 * Has the world of `namespace` end every session opened with a key of one of
 * `marks`, on behalf of the request Cloudflare gave `ray`.
 */
export const retiresIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (marks: readonly string[]): Promise<void> => {
    await asked(namespace, RETIRED_PATH, {
      method: 'POST',
      headers: rayHeaders(ray),
      body: JSON.stringify(marks),
    });
  };

/** Empties the world of `namespace`, a preview's, on behalf of the request Cloudflare gave `ray`. */
export const resetsIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (): Promise<void> => {
    await asked(namespace, RESET_PATH, {
      method: 'POST',
      headers: rayHeaders(ray),
    });
  };
