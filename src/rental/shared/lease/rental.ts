import { z } from 'zod';

import { fetchOk, fetchParsed } from '@/kernel/shared/http';
import { errorClass } from '@/kernel/shared/lib/error-class';

import { errorFields, logger } from '@/backend/shared/log';

/** How long a machine is rented for. */
export const RENTAL_MS = 30 * 60_000;

/** The secrets a launcher publishes a lease's Worker with: its own token, and the key that destroys. */
export type LauncherEnv = { LAUNCH_TOKEN?: string; VAST_CLEANUP_KEY?: string };

/** What rents a machine, which every label opens with: an Island flight, or a run of a script. */
export const RENTERS = ['island', 'gpu-run'] as const;
export type Renter = (typeof RENTERS)[number];

/** Whether `label` is one a machine is ordered under: its renter, its workflow run, and a random part. */
export const isLabel = (label: string, renter: Renter, run = String.raw`\d+`) =>
  new RegExp(String.raw`^${renter}-${run}-[\da-f]{24}$`).test(label);

/** Where the scripts' Worker answers about the rental ordered under `label`. */
export const leasePath = (label: string) => `/lease/${label}`;

/** The label of the script's rental that `url`, a `leasePath`, asks about, if it is one. */
export function labelAsked(url: string): string | undefined {
  const { pathname } = new URL(url);
  const label = pathname.split('/').at(-1) ?? '';
  return isLabel(label, 'gpu-run') && pathname === leasePath(label)
    ? label
    : undefined;
}

/** When a rental ends, in Unix milliseconds. */
export const withDeadlineSchema = z.object({ deadline: z.number() });

/** What a lease's Worker answers: when the machine will be destroyed, once that is armed. */
export const leaseSchema = withDeadlineSchema.partial();

/** A machine ordered, known at Vast by the random label it was ordered under. */
export const rentalSchema = withDeadlineSchema.extend({ label: z.string() });

const VastError = errorClass('VastError');
const LOG = logger(console, { object: 'lease' });

const instancesSchema = z.object({
  success: z.literal(true),
  instances: z.array(
    z.object({ id: z.number().int().positive(), label: z.string().nullable() }),
  ),
  next_token: z.string().nullish(),
});

/**
 * Has Vast destroy the machine ordered under `label`, and answers whether none
 * is left. Only that exact label is ours, since the account may hold other
 * machines. A machine just destroyed still answers false, so that the next
 * call confirms it is gone.
 */
async function release(label: string, token: string): Promise<boolean> {
  const asking = (method: 'GET' | 'DELETE'): RequestInit => ({
    method,
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  const api = 'https://console.vast.ai/api';
  const listed = await fetchParsed(
    `${api}/v1/instances/`,
    instancesSchema,
    VastError,
    asking('GET'),
  );
  const ours = listed.instances.find((instance) => instance.label === label);
  if (!ours) return (listed.next_token ?? '') === '';
  await fetchOk(`${api}/v0/instances/${ours.id}/`, VastError, asking('DELETE'));
  return false;
}

/**
 * `release`, for an alarm to ask with until it answers yes. A failure is logged
 * and answers no rather than propagating: the runtime gives up on an alarm that
 * keeps throwing, and this one has to outlast any outage, since the machine
 * bills until it is gone.
 */
export async function released(
  label: string,
  token: string | undefined,
): Promise<boolean> {
  if (token === undefined) return false;
  try {
    return await release(label, token);
  } catch (error) {
    LOG.error('release unconfirmed', errorFields(error));
    return false;
  }
}
