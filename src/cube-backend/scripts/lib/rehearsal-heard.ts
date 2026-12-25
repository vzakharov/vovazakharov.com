/** What a page of the rehearsal has heard from the world. */
import type { Living } from '@/cube/features/sound';
import type {
    Entry,
    Location,
    News,
    Presence,
    Seated,
} from '@/cube/shared/backend-protocol';

import { once } from './rehearsal-cues';
import type { PlayerPage } from './rehearsal-rig';

/** All `page` has heard of one kind of news. */
export async function newsOf<Kind extends News['news']>(
  page: PlayerPage,
  kind: Kind,
) {
  const heard = await page.heard();
  return heard.filter(
    (said): said is Extract<News, { news: Kind }> =>
      'news' in said && said.news === kind,
  );
}

/** Every entry of the ledger `page` has heard of, in turn. */
export const entriesOf = async (page: PlayerPage): Promise<Entry[]> =>
  (await newsOf(page, 'entries')).flatMap(({ entries }) => entries);

/** Resolves once `page` has heard of an entry that `isIt`, or fails with `missing`. */
export const entered = async (
  page: PlayerPage,
  isIt: (entry: Entry) => boolean,
  missing: string,
): Promise<void> =>
  once(
    async () => (await entriesOf(page)).some((entry) => isIt(entry)),
    missing,
  );

/** Resolves once `page` has heard that the room of key `room` is sold. */
export const sold = async (page: PlayerPage, room: string): Promise<void> =>
  entered(
    page,
    (entry) => entry.about === 'room' && entry.room === room,
    `${room} was never sold`,
  );

/** Whether something heard is of a being's body. */
export const isOfBeing = (said: News | Seated | Presence): said is Presence =>
  'id' in said && said.id.startsWith('being:');

type Seen = Living & { pose: Location };

/** The being as `page` last heard of it, null while it hears of none. */
export async function beingSeenBy(page: PlayerPage): Promise<Seen | null> {
  const last = (await page.heard()).findLast((said) => isOfBeing(said));
  if (last === undefined) return null;
  const { pose, being } = last;
  return pose === null || being === undefined ? null : { pose, being };
}
