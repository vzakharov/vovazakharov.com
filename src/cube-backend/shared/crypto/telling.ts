import type { z } from 'zod';

import { claimsIn, signed } from './signed';

/** How long what was signed may still be said, in ms. */
const SAID_WITHIN = 5 * 60 * 1000;

/**
 * How whoever holds a server's secret has it do something: `schema` is all it
 * can be told, and `label` sets that apart from whatever else is signed.
 */
export const tellingOf = <Said extends Readonly<Record<string, unknown>>>(
  label: string,
  schema: z.ZodType<Said>,
) => ({
  /** `said`, signed at `now` under the secret of the server that is to hear it. */
  sign: async (secret: string, said: Said, now: Date): Promise<string> =>
    signed(secret, label, said, new Date(now.getTime() + SAID_WITHIN)),

  /**
   * What `token` says, null where it is too late by `now` or was not signed
   * under `secret`. Throws of one that was, and is nothing `schema` knows:
   * whoever signed it hears why.
   */
  read: async (
    secret: string,
    token: string,
    now: Date,
  ): Promise<Said | null> => {
    const claims = await claimsIn(secret, label, token, now);
    return claims === null ? null : schema.parse(claims);
  },
});
