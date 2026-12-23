/** What any rehearsal waits for and says. */
import type { News } from '@/cube/shared/backend-protocol';

import type { PlayerPage } from './rehearsal-rig';

import { poll } from '@/kernel/scripts/lib/poll';

/** When the world's clock starts in every rehearsal. */
export const FROM = Date.UTC(2026, 11, 23, 12);

/** How long a scene is given to come to what it is about, on the machine's clock. */
const SCENE_MS = 180_000;

export const say = (line: string): void => {
  process.stdout.write(`${line}\n`);
};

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

/** Resolves once `isSo`, or fails with `missing`. */
export const once = async (
  isSo: () => Promise<boolean>,
  missing: string,
): Promise<void> => {
  await poll(isSo, { timeoutMs: SCENE_MS, everyMs: 50, missing });
};
