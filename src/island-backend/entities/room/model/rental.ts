import { z } from 'zod';

import type { Labeled } from '@/kernel/shared/typings';

/** The cutoff shared by a managed rental and its guest, in Unix milliseconds. */
export type WithDeadline = { deadline: number };
export type Rental = Labeled & WithDeadline;

// The alarm runs even if the runner disappears during the create request.
// Only an exact match for the random label assigned before ordering is ours.
export async function release(rental: Rental, token: string) {
  const api = 'https://console.vast.ai/api';
  const headers = { Authorization: `Bearer ${token}` };
  const response = await fetch(`${api}/v1/instances/`, {
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return false;
  const result = z
    .object({
      success: z.literal(true),
      instances: z.array(
        z.object({
          id: z.number().int().positive(),
          label: z.string().nullable(),
        }),
      ),
      next_token: z.string().nullish(),
    })
    .parse(await response.json());
  const match = result.instances.find((item) => item.label === rental.label);
  if (!match) return (result.next_token ?? '') === '';
  await fetch(`${api}/v0/instances/${match.id}/`, {
    method: 'DELETE',
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  // Verify absence on the next alarm even after a successful DELETE.
  return false;
}
