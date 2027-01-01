import { z } from 'zod';

import { fetchParsed } from '@/kernel/shared/http';
import { errorClass } from '@/kernel/shared/lib/error-class';

import { iceServersSchema } from '@/island/shared/flight-protocol';

const TurnError = errorClass('TurnError');

/** Longer than any flight, so no relay closes under one. */
const TTL_SECONDS = 35 * 60;

/** Cloudflare's answer, which names one server or lists several. */
const credentialsSchema = z.object({
  iceServers: z.union([
    iceServersSchema,
    iceServersSchema.element.transform((server) => [server]),
  ]),
});

export type TurnEnv = { TURN_KEY_ID?: string; TURN_API_TOKEN?: string };

/**
 * The servers a guest and the host connect through: public STUN, or, where the
 * Worker holds a Cloudflare TURN key, relays under credentials made for this
 * one flight.
 */
export async function iceServers({
  TURN_KEY_ID: key,
  TURN_API_TOKEN: token,
}: TurnEnv): Promise<z.infer<typeof iceServersSchema>> {
  if (key === undefined && token === undefined)
    return [{ urls: 'stun:stun.cloudflare.com:3478' }];
  if (key === undefined || token === undefined)
    throw new TurnError('Set both TURN_KEY_ID and TURN_API_TOKEN, or neither');
  const answer = await fetchParsed(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${key}/credentials/generate-ice-servers`,
    credentialsSchema,
    TurnError,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl: TTL_SECONDS }),
    },
  );
  return answer.iceServers;
}
