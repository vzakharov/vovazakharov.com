import type { z } from 'zod';

import { CUBE_BACKEND } from '@/cube/shared/backend-protocol';

/**
 * What the page's world answers at `path`, as `schema` reads it; null while it
 * is out of reach, which a page plays on without. An answer that makes no
 * sense throws.
 */
export async function asked<T>(
  path: string,
  schema: z.ZodType<T>,
): Promise<T | null> {
  const answer = await fetch(`${CUBE_BACKEND}${path}`).catch(() => null);
  return answer?.ok === true ? schema.parse(await answer.json()) : null;
}
