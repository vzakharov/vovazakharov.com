import type {
  DurableObjectNamespace,
  DurableObjectStub,
  RequestInit,
  Response as WorkerResponse,
} from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import { rayHeaders } from '@/backend/shared/log';

import {
  BYTES_32,
  drawingPathOf,
  LEDGER_PATH,
  RESET_PATH,
} from '@/cube/shared/backend-protocol';

/** What the Worker's `WORLD` is where the world is one to try things in. */
export const PREVIEW = 'preview';

/** Where the world's object is told of the keys retired. */
export const RETIRED_PATH = '/retired';

/** The marks of the cube keys whose sessions are good no more. */
export const RETIRED_MARKS = z.array(BYTES_32);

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

/** The whole ledger of the world of `namespace`, as the JSON of `ENTRIES`. */
export const ledgerOf =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (): Promise<string> =>
    (await asked(namespace, ray, LEDGER_PATH)).text();

/** What is drawn in each restroom of the world of `namespace`, by its key, as the JSON of `STROKES`, `null` where nothing is. */
export const drawnIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (room: string): Promise<string> =>
    (await asked(namespace, ray, drawingPathOf(room))).text();

/** Has the world of `namespace` end every session opened with a key of one of `marks`. */
export const retiresIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (marks: readonly string[]): Promise<void> => {
    await asked(namespace, ray, RETIRED_PATH, {
      method: 'POST',
      body: JSON.stringify(marks),
    });
  };

/** Empties the world of `namespace`, a preview's. */
export const resetsIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (): Promise<void> => {
    await asked(namespace, ray, RESET_PATH, { method: 'POST' });
  };
