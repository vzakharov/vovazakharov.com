import { z } from 'zod';

import { BYTES_32 } from './wire';

/** What names one cubon from the day it is granted until its drawing hangs, whoever holds it. */
export const CUBON_ID = z.string().regex(/^[\da-z-]{1,40}$/);

/** A gift good for one drawing pinned, and how many times it has been `passed` from one player to another. */
export const CUBON = z.object({
  id: CUBON_ID,
  passed: z.number().int().nonnegative(),
});

export type Cubon = z.infer<typeof CUBON>;

/** A cubon as its `giver` held it on sharing it: the ledger publishes all of this. */
const SHARED = z.object({
  giver: BYTES_32,
  id: CUBON_ID,
  passed: z
    .string()
    .regex(/^\d{1,9}$/)
    .transform(Number),
});

export type Shared = z.infer<typeof SHARED>;

/** What a link to a cubon carries: the cubon as it was shared, and a `seal` on that, which only the server can make. */
const CLAIM = SHARED.extend({ seal: BYTES_32 });

export type Claim = z.infer<typeof CLAIM>;

/** `claim` as a link has it. */
export const claimText = ({ giver, id, passed, seal }: Claim): string =>
  [giver, id, String(passed), seal].join('.');

/** The claim `text` is of, null where it is no whole one. */
export function claimIn(text: string): Claim | null {
  const [giver, id, passed, seal, ...more] = text.split('.');
  if (more.length > 0) return null;
  return CLAIM.safeParse({ giver, id, passed, seal }).data ?? null;
}

/** Where the Worker says whether a claim still gets anybody its cubon, and where whoever can sign for it has cubons granted. */
export const CUBON_PATH = '/cubon';

/** `CUBON_PATH`, asked about the claim `text` is of. */
export const claimPathOf = (text: string): string =>
  `${CUBON_PATH}?${new URLSearchParams({ claim: text }).toString()}`;

/** The text of the claim that `url`, made with `claimPathOf`, asks about. */
export const claimOf = (url: string): string =>
  z.string().parse(new URL(url).searchParams.get('claim'));

/** What `CUBON_PATH` answers with. */
export const CLAIMABLE = z.object({ isGood: z.boolean() });

export type Claimable = z.infer<typeof CLAIMABLE>;
