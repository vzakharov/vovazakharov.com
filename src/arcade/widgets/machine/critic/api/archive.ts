import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { answer, committed, openKept } from '@/scene/shared/lib/indexed-db';

import { LANGUAGE_VERSION } from '@/arcade/shared/language-version';
import { FAULTS, type Found, type Verdict } from '@/arcade/entities/game';

const DATABASE = 'arcade-found';
const FOUND = 'found';

const verdictSchema = z.object({
  fault: z.enum(FAULTS).nullable(),
  moves: z.array(z.number().int()),
  best: z.object({
    isWon: z.boolean(),
    ticks: z.number(),
    lives: z.number(),
    score: z.number(),
  }),
  novices: z.number(),
}) satisfies z.ZodType<Verdict>;

const foundBeforeSchema = z.object({
  text: z.string(),
  verdicts: z.array(verdictSchema),
}) satisfies z.ZodType<Found>;

const SPOKEN = `${String(LANGUAGE_VERSION.major)}.${String(LANGUAGE_VERSION.minor)}`;

/** Drops what was found in any other version of the language. */
async function swept(opened: IDBDatabase): Promise<void> {
  const store = opened.transaction(FOUND, 'readwrite').objectStore(FOUND);
  // A list is above every string, so that `[SPOKEN, []]` is past all of its own.
  store.delete(IDBKeyRange.upperBound([SPOKEN], true));
  store.delete(IDBKeyRange.lowerBound([SPOKEN, []], true));
  return committed(store.transaction);
}

/**
 * What critics found on earlier visits, kept in the browser's IndexedDB under
 * `[version, key]`, so that one browser looks for a machine's game once, and a
 * new version of the language starts blank. A machine's words are no part of
 * it: they are made anew, for a card reworded since to read the same to
 * everybody. A browser that keeps nothing looks again on each visit.
 */
export function openArchive() {
  let keeps = true;
  const refused = (): null => {
    keeps = false;
    return null;
  };
  const database = openKept(DATABASE, (opened) => {
    opened.createObjectStore(FOUND, { keyPath: ['version', 'key'] });
  }).then(async (opened) => {
    if (opened !== undefined) await swept(opened).catch(refused);
    return opened;
  });
  const opened = async (): Promise<IDBDatabase | undefined> =>
    keeps ? database : undefined;

  return {
    /** What was found of `key`; null for nothing kept. */
    recall: async (key: string): Promise<Found | null> => {
      const kept = await opened();
      if (kept === undefined) return null;
      const store = kept.transaction(FOUND, 'readonly').objectStore(FOUND);
      const row = await answer<unknown>(store.get([SPOKEN, key])).catch(
        refused,
      );
      return row === null || row === undefined
        ? null
        : foundBeforeSchema.parse(row);
    },
    keep: async (key: string, found: Found): Promise<void> => {
      const kept = await opened();
      if (kept === undefined) return;
      const store = kept.transaction(FOUND, 'readwrite').objectStore(FOUND);
      store.put({ version: SPOKEN, key, ...pick(found, 'text', 'verdicts') });
      await committed(store.transaction).catch(refused);
    },
  };
}
