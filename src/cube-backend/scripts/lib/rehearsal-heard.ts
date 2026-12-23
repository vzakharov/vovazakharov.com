/** What a page of the rehearsal has heard from the world. */
import type { Location, News } from '@/cube/shared/backend-protocol';
import type { Living } from '@/cube/features/sound';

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

type Seen = Living & { pose: Location };

/** The being as `page` last heard of it, null while it hears of none. */
export async function beingSeenBy(page: PlayerPage): Promise<Seen | null> {
  const last = (await page.heard()).findLast(
    (said) => 'id' in said && said.id.startsWith('being:'),
  );
  if (last === undefined || !('id' in last)) return null;
  const { pose, being } = last;
  return pose === null || being === undefined ? null : { pose, being };
}
