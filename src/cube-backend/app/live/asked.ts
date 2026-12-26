import type {
  DurableObjectNamespace,
  DurableObjectStub,
  RequestInit,
  Response as WorkerResponse,
} from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import { rayHeaders } from '@/backend/shared/log';

import {
  bytes32Schema,
  drawingPathOf,
  LEDGER_PATH,
  RESET_PATH,
} from '@/cube/shared/backend-protocol';

/** What the Worker's `WORLD` is where the world is one to try things in. */
export const PREVIEW = 'preview';

/** Where the world's object is told of a player who deleted their data. */
export const FORGOTTEN_PATH = '/forgotten';

/** The marks of the cube keys retired, and whose they were, null where nobody can say. */
export const forgottenSchema = z.object({
  marks: z.array(bytes32Schema),
  account: bytes32Schema.nullable(),
});

export type Forgotten = z.infer<typeof forgottenSchema>;

/** The one world of `namespace`. */
export const worldOf = (namespace: DurableObjectNamespace): DurableObjectStub =>
  namespace.getByName('cube');

/**
 * The answer of the world of `namespace` at `path`, for the request Cloudflare
 * gave `ray`; one it failed to give throws.
 */
async function asked(
  namespace: DurableObjectNamespace,
  ray: string | null,
  path: string,
  init: Omit<RequestInit, 'headers'> = {},
): Promise<WorkerResponse> {
  const response = await worldOf(namespace).fetch(`https://cube${path}`, {
    ...init,
    headers: rayHeaders(ray),
  });
  if (!response.ok) throw new Error(`The world answered ${response.status}`);
  return response;
}

/** The whole ledger of the world of `namespace`, as the JSON `entriesSchema` reads. */
export const ledgerOf =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (): Promise<string> =>
    (await asked(namespace, ray, LEDGER_PATH)).text();

/**
 * The drawing in a restroom of the world of `namespace`, by the room's key, as
 * the JSON of a `Drawing`, `null` where none hangs.
 */
export const drawnIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (room: string): Promise<string> =>
    (await asked(namespace, ray, drawingPathOf(room))).text();

/** Has the world of `namespace` forget a player, as `World.forget` does. */
export const forgetsIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (forgotten: Forgotten): Promise<void> => {
    await asked(namespace, ray, FORGOTTEN_PATH, {
      method: 'POST',
      body: JSON.stringify(forgotten),
    });
  };

/** Empties the world of `namespace`, a preview's. */
export const resetsIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (): Promise<void> => {
    await asked(namespace, ray, RESET_PATH, { method: 'POST' });
  };
