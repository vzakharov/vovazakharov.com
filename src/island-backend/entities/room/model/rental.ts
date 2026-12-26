import { z } from 'zod';

import { fetchOk, fetchParsed } from '@/kernel/shared/http';
import { errorClass } from '@/kernel/shared/lib/error-class';

/** The cutoff a rental and everyone in its flight share, in Unix milliseconds. */
export const withDeadlineSchema = z.object({ deadline: z.number() });

/** A GPU ordered for one flight, known at Vast by the random label it was ordered under. */
export const rentalSchema = withDeadlineSchema.extend({ label: z.string() });

const VastError = errorClass('VastError');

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
export async function release(label: string, token: string): Promise<boolean> {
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
