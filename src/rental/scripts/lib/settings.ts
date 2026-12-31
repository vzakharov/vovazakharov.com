import { z } from 'zod';

import { PublicError } from './runtime.ts';

/**
 * The settings `schema` names, read from the environment. A failure lists only
 * which are wrong, since a Zod error can quote a secret.
 */
export function readSettings<T extends z.ZodObject>(
  schema: T,
  env: NodeJS.ProcessEnv,
) {
  const result = schema.safeParse(env);
  if (!result.success) {
    const invalid = Object.keys(schema.shape).filter((name) =>
      result.error.issues.some((issue) => issue.path[0] === name),
    );
    throw new PublicError(`Missing or invalid settings: ${invalid.join(', ')}`);
  }
  return result.data;
}

export const requiredSchema = z.string().trim().min(1);
/** What every step of a rental's workflow has, its cleanup included. */
export const stepSchema = z.object({
  GITHUB_RUN_ID: z.string().regex(/^\d+$/),
  RUNNER_TEMP: requiredSchema,
  VAST_API_KEY: requiredSchema,
});
/** What it takes to publish a lease's Worker. */
export const publishingSchema = z.object({
  CLOUDFLARE_API_TOKEN: requiredSchema,
  CLOUDFLARE_ACCOUNT_ID: requiredSchema,
  VAST_CLEANUP_KEY: requiredSchema,
});
