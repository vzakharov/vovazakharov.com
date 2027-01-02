import type {
  DurableObjectNamespace,
  DurableObjectStub,
  RequestInit,
  Response as WorkerResponse,
} from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import { rayHeaders } from '@/backend/shared/log';

import {
  type Browser,
  bytes32Schema,
  claimPathOf,
  drawingPathOf,
  LEDGER_PATH,
  RESET_PATH,
  SHOWN_PATH,
} from '@/cube/shared/backend-protocol';

import {
  GRANT_REFUSALS,
  type Granting,
  type GrantRefusal,
} from '@/cube-backend/shared/cubon-seals';
import {
  TEND_REFUSALS,
  type Tending,
  type TendRefusal,
} from '@/cube-backend/shared/tending';

/** What the Worker's `WORLD` is where the world is one to try things in. */
export const PREVIEW = 'preview';

/** Where the world's object is told of a player who deleted their data. */
export const FORGOTTEN_PATH = '/forgotten';

/** Where it is told a `Tending` whose signature is good, and answers why it did not do it, null where it did. */
export const TENDED_PATH = '/tended';

/** Where it is told a `Granting` whose signature is good, and answers why it did not do it, null where it did. */
export const GRANTED_PATH = '/granted';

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

/** What it answers at `path` once told `what`. */
const told = async (
  namespace: DurableObjectNamespace,
  ray: string | null,
  path: string,
  what: object,
): Promise<WorkerResponse> =>
  asked(namespace, ray, path, { method: 'POST', body: JSON.stringify(what) });

/** The whole ledger of the world of `namespace`, as the JSON `entriesSchema` reads. */
export const ledgerOf =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (): Promise<string> =>
    (await asked(namespace, ray, LEDGER_PATH)).text();

/**
 * What is drawn in a restroom of the world of `namespace`, by the room's key, as
 * the JSON of a `Drawing`, `null` where there is nothing to show.
 */
export const drawnIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (room: string): Promise<string> =>
    (await asked(namespace, ray, drawingPathOf(room))).text();

/** Has the world of `namespace` do something to a drawing, or says why not, as `World.tend` does. */
export const tendsIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (tending: Tending): Promise<TendRefusal | null> => {
    const answer = await told(namespace, ray, TENDED_PATH, tending);
    return z
      .enum(TEND_REFUSALS)
      .nullable()
      .parse(await answer.json());
  };

/** Whether a claim on a cubon of the world of `namespace` gets anybody it, by the claim's text, as the JSON `claimableSchema` reads. */
export const claimableIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (claim: string): Promise<string> =>
    (await asked(namespace, ray, claimPathOf(claim))).text();

/** Has the world of `namespace` give a player cubons, or says why not. */
export const grantsIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (granting: Granting): Promise<GrantRefusal | null> => {
    const answer = await told(namespace, ray, GRANTED_PATH, granting);
    return z
      .enum(GRANT_REFUSALS)
      .nullable()
      .parse(await answer.json());
  };

/** Has the world of `namespace` forget a player, as `World.forget` does. */
export const forgetsIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (forgotten: Forgotten): Promise<void> => {
    await told(namespace, ray, FORGOTTEN_PATH, forgotten);
  };

/** Tells the world of `namespace` that a browser has shown what it was pushed, as `World.shown` hears it. */
export const showsIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (browser: Browser): Promise<void> => {
    await told(namespace, ray, SHOWN_PATH, browser);
  };

/** Empties the world of `namespace`, a preview's. */
export const resetsIn =
  (namespace: DurableObjectNamespace, ray: string | null) =>
  async (): Promise<void> => {
    await asked(namespace, ray, RESET_PATH, { method: 'POST' });
  };
