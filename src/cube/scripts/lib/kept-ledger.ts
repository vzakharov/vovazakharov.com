import {
  entriesSchema,
  type Entry,
  pocketOwnerOf,
  thingOf,
} from '@/cube/shared/backend-protocol';

/** The entries in `text`, which throws where it is no ledger. */
export const entriesIn = (text: string): Entry[] =>
  entriesSchema.parse(JSON.parse(text));

/** `entries` as a file: a line each, by what they are about, so a diff reads. */
export function filed(entries: readonly Entry[]): string {
  const lines = entries
    .map((entry) => ({ thing: thingOf(entry), line: JSON.stringify(entry) }))
    .toSorted((a, b) => (a.thing < b.thing ? -1 : 1))
    .map(({ line }) => line);
  return lines.length === 0 ? '[]\n' : `[\n${lines.join(',\n')}\n]\n`;
}

/**
 * The server's `entries`, to be kept in place of `before`. The server keeps
 * every entry it ever wrote, so one that is short of any has lost its world,
 * and this throws rather than have the loss written over the copy.
 */
export function keeping(
  before: readonly Entry[],
  entries: readonly Entry[],
): readonly Entry[] {
  const now = new Map(entries.map((entry) => [thingOf(entry), entry.seq]));
  const lost = before.filter(
    (entry) => (now.get(thingOf(entry)) ?? 0) < entry.seq,
  );
  const [first] = lost;
  if (first === undefined) return entries;
  throw new Error(
    `The server has lost ${lost.length} of the ${before.length} entries kept, ${thingOf(first)} first`,
  );
}

/**
 * What a page is built with: all but players' own entries, which no page shows
 * but its player's, whom the server tells of theirs at every hello.
 */
export const bakedFrom = (entries: readonly Entry[]): Entry[] =>
  entries.filter((entry) => pocketOwnerOf(entry) === null);
