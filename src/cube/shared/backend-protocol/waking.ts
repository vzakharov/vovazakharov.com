import { z } from 'zod';

/** What a creature goes by in the code. */
export const creatureNameSchema = z.string().min(1);

/**
 * The creatures that came alive out of a player's drawings and that their page
 * is to tell them of, by name: none while a browser of theirs is pushed to.
 */
export const wokenSchema = z.object({ woken: creatureNameSchema.array() });

/** A browser to push to, by the address its push service gave it, which nobody else knows. */
export const browserSchema = z.object({ endpoint: z.url().max(2000) });

export type Browser = z.infer<typeof browserSchema>;

/** The public half of a P-256 key, a point left uncompressed, in base64url. */
export const pushKeySchema = z.string().regex(/^[\w-]{87}$/);

/** Where a browser says that it has shown the push last sent to it, as a `Browser`. */
export const SHOWN_PATH = '/shown';
