import {
  CUBE_BACKEND,
  entriesSchema,
  LEDGER_PATH,
  overlaid,
} from '@/cube/shared/backend-protocol';
import { type Altered, alteredBy } from '@/cube/entities/ledger';

/** How long the world is given to answer, in milliseconds. */
const PATIENCE = 5000;

/**
 * The drawings that hang in the world now, asked of its server by a page that
 * has no connection to it, or none yet; null where it is out of reach. An
 * answer that makes no sense throws.
 */
export async function drawingsNow(): Promise<Altered['drawings'] | null> {
  const signal = AbortSignal.timeout(PATIENCE);
  const answer = await fetch(`${CUBE_BACKEND}${LEDGER_PATH}`, { signal }).catch(
    () => null,
  );
  if (answer?.ok !== true) return null;
  const entries = entriesSchema.parse(await answer.json());
  return alteredBy(overlaid(new Map(), entries)).drawings;
}
