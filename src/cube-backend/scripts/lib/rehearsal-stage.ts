/** What every rehearsal of a mannequin is told with: a stage, what is heard on it, and the lighting of one. */
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { themeOf } from '@/cube/entities/theme';
import type { Pose } from '@/cube/entities/world';
import { findIn } from '@/cube/features/decor';
import { mannequinFeet, mannequinIn } from '@/cube/features/happenings';

import type { Life } from '@/cube-backend/features/beings';

import { once, say } from './rehearsal-cues';
import { beingSeenBy, newsOf } from './rehearsal-heard';
import { eyeBy, nthIn, settingsOf } from './rehearsal-places';
import type { Clocked, PlayerPage, Rig } from './rehearsal-rig';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

export const STAGE_FRAMES = path.resolve(
  REPO_ROOT,
  flag('out') ?? 'tmp/cube/rehearsal',
);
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

/** What the scenes are told with: the rig, and a camera numbering its frames. */
export type Stage = Rig & {
  shoot: (page: PlayerPage, what: string) => Promise<void>;
  /** Waits for the world's clock, going slowly, to read `at`. */
  until: (at: number) => Promise<void>;
};

/** Has a new player take the `turn`th matchbox on the floor of `matches` at least. */
async function boxed(
  { hurry, worldNow, player, shoot, until }: Stage,
  turn: number,
  matches: number,
): Promise<PlayerPage> {
  const page = await player();
  const box = nthIn(
    settings,
    (setting) => {
      const find = findIn(setting, themeOf(FLOOR).decor);
      return find?.as === 'matchbox' && find.matches >= matches ? find : null;
    },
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
  await page.press('KeyE');
  await once(
    async () =>
      (await newsOf(page, 'entries')).some(({ entries }) =>
        entries.some(
          (entry) => entry.about === 'player' && entry.matchboxes.length > 0,
        ),
      ),
    'The matchbox was never taken',
  );
  await until(worldNow() + 700);
  await shoot(page, 'the-matchbox-taken');
  return page;
}

/** Has the player of `page` strike a match and light the `turn`th mannequin on the floor, which they stand `at`. */
export async function ignited(
  { worldNow, shoot, until }: Stage,
  page: PlayerPage,
  turn: number,
): Promise<Pose> {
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
  await page.press('Digit1');
  await until(worldNow() + 1000);
  // The row fades on the page's clock, which nothing slows.
  await page.evaluate(
    'for (const told of document.getAnimations()) { told.pause(); told.currentTime = 500; }',
    z.unknown(),
  );
  await shoot(page, 'the-row');
  await page.evaluate(
    'for (const told of document.getAnimations()) told.play();',
    z.unknown(),
  );
  await until(worldNow() + 2500);
  await shoot(page, 'the-mannequin');
  await page.press('Space');
  await once(
    async () => (await beingSeenBy(page)) !== null,
    'The mannequin never burnt',
  );
  await until(worldNow() + 1500);
  await shoot(page, 'alight');
  await until(worldNow() + 3000);
  await shoot(page, 'it-runs');
  return at;
}

/** Has a new player take a matchbox and light a mannequin, the `turn`th of each on the floor, the box one of `matches` at least; they stand `at` it. */
export async function lit(
  stage: Stage,
  turn: number,
  matches = 1,
): Promise<{ page: PlayerPage; at: Pose }> {
  const page = await boxed(stage, turn, matches);
  return { page, at: await ignited(stage, page, turn) };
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

/** Hurries the beings on, a course at a time, until all stand by, and stops the clock. */
export const onToAll = async (rig: Clocked): Promise<Life[]> => {
  const { hurry, worldNow } = rig;
  const lives = await hurry(worldNow(), 0);
  if (lives.length > 0 && lives.every((life) => isStandingBy(life))) {
    return lives;
  }
  const due = Math.min(...lives.map((life) => courseEnd(life)));
  await hurry(Math.max(worldNow(), due) + 1, 0);
  return onToAll(rig);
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
      await page.shoot(path.join(STAGE_FRAMES, `${number}-${what}.jpg`));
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
