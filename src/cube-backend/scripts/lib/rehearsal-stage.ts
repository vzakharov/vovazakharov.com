/** What every rehearsal of a mannequin is told with: a stage, what is heard on it, and the lighting of one. */
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { overlaid } from '@/cube/shared/backend-protocol';
import { alteredBy } from '@/cube/entities/ledger';
import { type Pose, roomKey } from '@/cube/entities/world';
import { mannequinFeet, mannequinIn } from '@/cube/features/happenings';

import { endOf, type Life } from '@/cube-backend/features/beings';

import { framesIn, isSo, once } from './rehearsal-cues';
import {
  beingSeenBy,
  entered,
  entriesOf,
  isOfBeing,
  newsOf,
} from './rehearsal-heard';
import type { PlayerPage } from './rehearsal-page';
import { eyeBy, eyeByBox, nthIn, settingsOf } from './rehearsal-places';
import type { Clocked, Rig } from './rehearsal-rig';
import { isStandingBy } from './standing-by';

import { flag } from '@/kernel/scripts/lib/argv';
import { say } from '@/kernel/scripts/lib/say';

export const STAGE_FRAMES = framesIn('rehearsal');
export const FLOOR = Number(flag('floor') ?? '20');

/**
 * How fast the clock goes, against the machine's, in a scene no card draws, and
 * in what is played `closely` whatever draws it.
 */
export const SLOWLY = 0.1;

const settings = await settingsOf(FLOOR, 40);

/** What the scenes are told with: the rig, and a camera numbering its frames. */
export type Stage = Rig & {
  /** Lets the clock go on from where it stands, as fast as the scene goes; answers as `hurry` does. */
  goOn: () => Promise<Life[]>;
  /**
   * Plays what turns on how soon the rehearsal acts: what it is to catch by
   * looking, or a key held for just so long. Word takes a while to a rented
   * card and back, which at a quicker pace is as long as a whole lunge. One is
   * never played inside another.
   */
  closely: <T>(play: () => Promise<T>) => Promise<T>;
  shoot: (page: PlayerPage, what: string) => Promise<void>;
  /** Waits for the world's clock to read `at`. */
  until: (at: number) => Promise<void>;
};

/** Has a new player take the `turn`th matchbox on the floor of `matches` at least. */
async function boxed(
  { goOn, worldNow, player, shoot, until }: Stage,
  turn: number,
  matches: number,
): Promise<PlayerPage> {
  const page = await player();
  await goOn();
  await page.standAt(eyeByBox(settings, turn, matches));
  await page.evaluate('void cube.giveCubles(100000)', z.unknown());
  await entered(
    page,
    (entry) => entry.about === 'player' && entry.balance >= 100_000,
    'The cubles never came',
  );
  await page.drawn(2);
  await shoot(page, 'the-matchbox');
  await page.press('KeyE');
  await entered(
    page,
    (entry) => entry.about === 'player' && entry.matchboxes.length > 0,
    'The matchbox was never taken',
  );
  await until(worldNow() + 700);
  await shoot(page, 'the-matchbox-taken');
  return page;
}

/** Whether a hint on `page` offers its player `what`. */
export const isOffered = async (
  page: PlayerPage,
  what: string,
): Promise<boolean> =>
  isSo(page, `document.body.innerText.includes('${what}')`);

/** What has become of the mannequins somebody lit, as far as `page` has heard. */
const mannequinsHeardOf = async (page: PlayerPage) =>
  alteredBy(overlaid(new Map(), await entriesOf(page))).mannequins;

/**
 * Has the player of `page` strike a match and light a mannequin, the `turn`th
 * on the floor of those not out by what they have heard; they stand `at` it.
 */
export async function ignited(
  { worldNow, shoot, until }: Stage,
  page: PlayerPage,
  turn = 0,
): Promise<Pose> {
  const heardOf = await mannequinsHeardOf(page);
  const mannequin = nthIn(
    settings,
    (setting) => {
      const [here, later] = [0, 90].map((seconds) =>
        mannequinIn(setting, FLOOR, worldNow() / 1000 + seconds, heardOf),
      );
      return here === null || here === undefined || later === null
        ? null
        : mannequinFeet(setting, here.chance);
    },
    turn,
  );
  const at = eyeBy(mannequin.room, mannequin.found, 0.18);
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
  // A match fired while the hands still come up is struck, and put to nobody.
  await once(
    async () => isOffered(page, 'to set on fire'),
    'The mannequin was never offered to the match',
  );
  await shoot(page, 'the-mannequin');
  await page.press('Space');
  // Of another burning already they may have heard long since.
  await once(
    async () =>
      (await mannequinsHeardOf(page)).get(roomKey(mannequin.room)) === null,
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

/** Has the player of `page` hold up a match, to be struck when they please. */
export async function heldUp(page: PlayerPage): Promise<void> {
  await page.press('Digit1');
  await once(
    async () => isOffered(page, 'to light a match'),
    'No match was ever held up',
  );
}

/** Hurries the being on, a course at a time, until `isIt`, and stops the clock; null once it is gone. */
export const onTo = async (
  rig: Clocked,
  isIt: (life: Life) => boolean,
): Promise<Life | null> => {
  const { hurry, worldNow } = rig;
  const [life] = await hurry(worldNow(), 0);
  if (life === undefined || isIt(life)) return life ?? null;
  await hurry(Math.max(worldNow(), endOf(life.plan.course)) + 1, 0);
  return onTo(rig, isIt);
};

/** Hurries the beings on, a course at a time, until all stand by, and stops the clock. */
export const onToAll = async (rig: Clocked): Promise<Life[]> => {
  const { hurry, worldNow } = rig;
  const lives = await hurry(worldNow(), 0);
  if (lives.length > 0 && lives.every((life) => isStandingBy(life))) {
    return lives;
  }
  const due = Math.min(...lives.map(({ plan }) => endOf(plan.course)));
  await hurry(Math.max(worldNow(), due) + 1, 0);
  return onToAll(rig);
};

/**
 * A minute on, once all of `pages` have heard of the being again: a page takes
 * a leap that long for a dead connection, and opens another.
 */
export async function minuteOn(
  { goOn, hurry, worldNow }: Stage,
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
          heard.slice(last).some((said) => isOfBeing(said))
        );
      }, 'A page never heard of it again'),
    ),
  );
  await goOn();
}

/** The stage of `rig`, its frames numbered as they are shot. */
export function stageOf(rig: Rig): Stage {
  const { hurry, worldNow } = rig;
  const pace = rig.paced(SLOWLY);
  let isClose = false;
  const rate = (): number => (isClose ? SLOWLY : pace);
  const goOn = async (): Promise<Life[]> => hurry(worldNow(), rate());
  let count = 0;
  return {
    ...rig,
    goOn,
    closely: async (play) => {
      isClose = true;
      await goOn();
      const played = await play();
      isClose = false;
      await goOn();
      return played;
    },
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
      await hurry(at, rate());
    },
    until: async (at) => sleep(Math.max(0, (at - worldNow()) / rate())),
  };
}
