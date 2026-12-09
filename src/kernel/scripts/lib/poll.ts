import { setTimeout as sleep } from 'node:timers/promises';

/** How long `poll` waits, how often it looks, and what it throws on giving up. */
type Polling = {
  timeoutMs: number;
  everyMs: number;
  missing: string;
};

/**
 * Calls `look` every `everyMs` until it returns something other than
 * `undefined`, `null` or `false`, and resolves to that; past `timeoutMs` it
 * rejects with `missing`. A rejection from `look` rejects at once.
 */
export async function poll<Found>(
  look: () => Promise<Found | false | null | undefined>,
  { timeoutMs, everyMs, missing }: Polling,
): Promise<Found> {
  const deadline = Date.now() + timeoutMs;
  const tryAgain = async (): Promise<Found> => {
    const found = await look();
    if (found !== undefined && found !== null && found !== false) return found;
    if (Date.now() > deadline) throw new Error(missing);
    await sleep(everyMs);
    return tryAgain();
  };
  return tryAgain();
}
