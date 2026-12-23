/** What every rehearsal of a mannequin is told with: a stage, what is heard on it, and the lighting of one. */
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import type { Location } from '@/cube/shared/backend-protocol';
import { themeOf } from '@/cube/entities/theme';
import type { Pose } from '@/cube/entities/world';
import { matchboxIn } from '@/cube/features/decor';
import { mannequinFeet, mannequinIn } from '@/cube/features/happenings';
import type { Living } from '@/cube/features/sound';

import type { Life } from '@/cube-backend/features/beings';

import { newsOf, once, say } from './rehearsal-cues';
import { eyeBy, nthIn, settingsOf } from './rehearsal-places';
import type { Clocked, PlayerPage, Rig } from './rehearsal-rig';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const FRAMES = path.resolve(REPO_ROOT, flag('out') ?? 'tmp/cube/rehearsal');
export const FLOOR = Number(flag('floor') ?? '20');

/** How fast the clock goes in a scene, against the machine's. */
export const SLOWLY = 0.1;

const settings = await settingsOf(FLOOR, 40);

/** When the course a being is on ends. */
export const courseEnd = ({ plan }: Life): number =>
  plan.course.starts + 1000 * (plan.course.marks.at(-1)?.t ?? 0);

/** Whether a being stands by its quarry, to go on at their first step: no other course takes an hour. */
export const isStandingBy = (life: Life): boolean =>
  life.being.state === 'hunting' &&
  courseEnd(life) - life.plan.course.starts > 3_600_000;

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

/** What the scenes are told with: the rig, and a camera numbering its frames. */
export type Stage = Rig & {
  shoot: (page: PlayerPage, what: string) => Promise<void>;
  /** Waits for the world's clock, going slowly, to read `at`. */
  until: (at: number) => Promise<void>;
};

/** Has whoever `page` is take the match of the `turn`th box on the floor, given the cubles for that and more. */
export async function tookMatch(
  { hurry, worldNow, shoot, until }: Stage,
  page: PlayerPage,
  turn: number,
): Promise<void> {
  const box = nthIn(
    settings,
    (setting) => matchboxIn(setting, themeOf(FLOOR).decor),
    turn,
  );
  await hurry(worldNow(), SLOWLY);
  await page.standAt(eyeBy(box.room, box.found.at, 0.17));
  await page.evaluate('void cube.giveCubles(100000)', z.unknown());
  await once(
    async () =>
      (await newsOf(page, 'entries')).some(({ entries }) =>
        entries.some(
          (entry) => entry.about === 'player' && entry.balance >= 100_000,
        ),
      ),
    'The cubles never came',
  );
  await page.drawn(2);
  await shoot(page, 'the-matchbox');
  const heard = (await newsOf(page, 'entries')).length;
  await page.press('KeyE');
  await once(
    async () =>
      (await newsOf(page, 'entries'))
        .slice(heard)
        .some(({ entries }) =>
          entries.some(
            (entry) =>
              entry.about === 'player' && (entry.carries.match ?? 0) > 0,
          ),
        ),
    'The match was never taken',
  );
  await until(worldNow() + 700);
  await shoot(page, 'the-match-taken');
}

/** Has a new player take a match, strike it and light a mannequin, the `turn`th of each on the floor; they stand `at` it. */
export async function lit(
  stage: Stage,
  turn: number,
): Promise<{ page: PlayerPage; at: Pose }> {
  const { worldNow, player, shoot, until } = stage;
  const page = await player();
  await tookMatch(stage, page, turn);
  const mannequin = nthIn(
    settings,
    (setting) => {
      const [here, later] = [0, 90].map((seconds) =>
        mannequinIn(setting, FLOOR, worldNow() / 1000 + seconds, new Map()),
      );
      return later === null ? null : (here ?? null);
    },
    turn,
  );
  const { room, found } = mannequin;
  const at = eyeBy(room, mannequinFeet(found.chance), 0.18);
  await page.standAt(at);
  await page.press('KeyI');
  await page.click('Take a match');
  await until(worldNow() + 2500);
  await shoot(page, 'the-mannequin');
  await page.press('KeyE');
  await once(
    async () => (await beingSeenBy(page)) !== null,
    'The mannequin never burnt',
  );
  await until(worldNow() + 1500);
  await shoot(page, 'alight');
  await until(worldNow() + 3000);
  await shoot(page, 'it-runs');
  return { page, at };
}

/** Hurries the being on, a course at a time, until `isIt`, and stops the clock; null once it is gone. */
export const onTo = async (
  rig: Clocked,
  isIt: (life: Life) => boolean,
): Promise<Life | null> => {
  const { hurry, worldNow } = rig;
  const [life] = await hurry(worldNow(), 0);
  if (life === undefined || isIt(life)) return life ?? null;
  await hurry(Math.max(worldNow(), courseEnd(life)) + 1, 0);
  return onTo(rig, isIt);
};

/**
 * A minute on, once all of `pages` have heard of the being again: a page takes
 * a leap that long for a dead connection, and opens another.
 */
export async function minuteOn(
  { hurry, worldNow }: Clocked,
  pages: readonly PlayerPage[],
): Promise<void> {
  const welcomes = await Promise.all(
    pages.map(async (page) => (await newsOf(page, 'welcome')).length),
  );
  await hurry(worldNow() + 60_000, 1);
  await Promise.all(
    pages.map(async (page, index) =>
      once(async () => {
        const heard = await page.heard();
        const last = heard.findLastIndex(
          (said) => 'news' in said && said.news === 'welcome',
        );
        return (
          (await newsOf(page, 'welcome')).length > (welcomes[index] ?? 0) &&
          heard
            .slice(last)
            .some((said) => 'id' in said && said.id.startsWith('being:'))
        );
      }, 'A page never heard of it again'),
    ),
  );
  await hurry(worldNow(), SLOWLY);
}

/** The stage of `rig`, its frames numbered as they are shot. */
export function stageOf(rig: Rig): Stage {
  const { hurry, worldNow } = rig;
  let count = 0;
  return {
    ...rig,
    shoot: async (page, what) => {
      const at = worldNow();
      await hurry(at, 0);
      await page.drawn(8);
      count += 1;
      const number = String(count).padStart(2, '0');
      await page.shoot(path.join(FRAMES, `${number}-${what}.jpg`));
      const seen = await beingSeenBy(page);
      say(
        seen === null
          ? '  it hears of no being'
          : `  ${seen.being.state} in ${seen.pose.room}, ${JSON.stringify(seen.pose)}, after ${JSON.stringify(seen.being.prey)}`,
      );
      await hurry(at, SLOWLY);
    },
    until: async (at) => sleep(Math.max(0, (at - worldNow()) / SLOWLY)),
  };
}
