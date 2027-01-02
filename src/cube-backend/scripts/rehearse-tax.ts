/**
 * Plays a player turning up in places in the browser, against the cube's
 * Worker on this machine: by an address far from where they were, which is
 * taxed once it has waited, by loading the page again, which is not, and by an
 * address put into the open page, from which they go back by the tag, then by
 * the browser, neither of them taxed, and where they then stay. Then come the
 * presses that take the tax before its time: for a matchbox, a match to strike,
 * a room and a trip to it; and a phone, where the tag is tapped. What a press
 * takes is to be on the screen before it: its price, and the tax while one is
 * owed.
 *
 *   pnpm rehearse:tax                 # frames to tmp/cube/tax/
 *   pnpm rehearse:tax --out <dir>     # frames there instead
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import {
  encodeAddress,
  planted,
  type Pose,
  taxOf,
} from '@/cube/entities/world';

import { framesIn, FROM, isSo, once, steppedTo } from './lib/rehearsal-cues';
import { newsOf } from './lib/rehearsal-heard';
import type { PlayerPage } from './lib/rehearsal-page';
import {
  eyeByBox,
  eyeBySign,
  forSaleOn,
  settingsOf,
} from './lib/rehearsal-places';
import { rehearsed } from './lib/rehearsal-rig';

import { say } from '@/kernel/scripts/lib/say';

const FRAMES = framesIn('tax');

/** A place by a matchbox on floor `n`. */
const placeOn = async (n: number): Promise<Pose> =>
  eyeByBox(await settingsOf(n, 40), 0);

const [HOME, FAR, SHOP] = [
  await placeOn(20),
  await placeOn(30),
  await placeOn(25),
];
const LOT = eyeBySign(await forSaleOn(22, 40));

/** What `page` has been told it paid for turning up, since it was last loaded. */
const taxes = async (page: PlayerPage): Promise<number[]> =>
  (await newsOf(page, 'taxed')).map(({ price }) => price);

/** Page source for the first `element` that opens with `what`, undefined where none does. */
const saying = (element: 'p' | 'button', what: string): string =>
  `[...document.querySelectorAll('${element}')].find(({ textContent }) => textContent.startsWith('${what}'))`;

/** Page source for whether the tag of a tax that has been taken is up. */
const TAGGED = `(${saying('p', 'Teleportation tax paid')} !== undefined)`;

/** Page source for whether the element it is asked of says a tax with its price. */
const WITH_TAX = `textContent.includes('+ tax')`;

/** Page source for whether the price of the matchbox in reach is up, a tax said with it only if `hasTax`, and no line told over it. */
const priced = (hasTax: boolean): string => `(() => {
  const tag = ${saying('p', 'Matchbox')};
  if (tag?.${WITH_TAX} !== ${String(hasTax)}) return false;
  const { top, bottom } = tag.getBoundingClientRect();
  return [...document.querySelectorAll('output')].every((line) => {
    const { y, height } = line.getBoundingClientRect();
    return height === 0 || y >= bottom || y + height <= top;
  });
})()`;

/** Page source for the way back on the tag of a tax yet to be taken, undefined where none is. */
const WAY_BACK = saying('button', 'Go back');

/** Page source for whether that tag is up. */
const OWED = `(${WAY_BACK} !== undefined)`;

/**
 * Has `page` note by itself, as `window[as]`, once `isUp`, page source, holds:
 * what comes and goes stays for seconds, which a slow machine takes between two
 * questions.
 */
const noting = async (
  page: PlayerPage,
  as: string,
  isUp: string,
): Promise<unknown> =>
  page.evaluate(
    `(() => {
      const note = () => { window.${as} ||= ${isUp}; };
      note();
      new MutationObserver(note).observe(document.body, { childList: true, subtree: true });
    })()`,
    z.unknown(),
  );

/** Page source for the row of matchboxes and the line of the balance, each undefined where it is not up. */
const ROW = `document.querySelector('ol')?.getBoundingClientRect()`;
const BALANCE = `[...document.querySelectorAll('output')].find(({ textContent }) => textContent.startsWith('Cubles spent') || textContent.includes('−'))?.getBoundingClientRect()`;

/** Where the button that goes to a room is, in the list of them. */
const GO_THERE = 'dialog section button';

/**
 * Stops whatever comes and goes by itself on `page` once `isUp`, page source,
 * holds: a slow machine takes its picture long after.
 */
const held = async (page: PlayerPage, isUp: string): Promise<unknown> =>
  page.evaluate(
    `new Promise((done) => {
      const look = () => {
        if (!(${isUp})) return requestAnimationFrame(look);
        for (const each of document.getAnimations()) {
          each.pause();
          each.currentTime = 700;
        }
        done();
      };
      look();
    })`,
    z.unknown(),
    { awaitPromise: true },
  );

/**
 * Resolves once `page` has been told of `count` taxes, the last for coming to
 * floor `n`, after `paid` others.
 */
async function taxedFor(
  page: PlayerPage,
  { n }: Pose,
  count: number,
  paid: number,
): Promise<void> {
  await once(
    async () => (await taxes(page)).length === count,
    `No tax for floor ${String(n)}`,
  );
  const tax = (await taxes(page)).at(-1);
  assert.equal(tax, taxOf({ on: 'teleportation', lately: paid }));
  say(`taxed ${String(tax)} for floor ${String(n)}`);
}

/** Puts a finger on the way back where `page` shows it, and lifts it. */
async function tappedBack(page: PlayerPage): Promise<void> {
  const at = await page.evaluate(
    `(() => {
      const { x, y, width, height } = ${WAY_BACK}.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    })()`,
    z.object({ x: z.number(), y: z.number() }),
  );
  await page.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [at],
  });
  await page.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

await rehearsed(async (rig) => {
  const { hurry, player, worldNow } = rig;
  await hurry(FROM, 1);
  const page = await player();
  const shoot = async (what: string): Promise<void> =>
    page.shoot(path.join(FRAMES, `${what}.jpg`));
  const stepped: typeof once = async (isMet, missing) =>
    steppedTo(rig, page, isMet, missing);
  /** Resolves once `page` has been told of a tax it owes, the `count`th it has, and shows the way back. */
  const owing = async (count: number): Promise<void> => {
    await stepped(
      async () => {
        const told = (await newsOf(page, 'owed')).map(
          ({ owed }) => owed !== null,
        );
        return told.at(-1) === true && told.filter(Boolean).length === count;
      },
      `Nothing was owed for the ${String(count)}. time`,
    );
    await stepped(async () => isSo(page, OWED), 'No way back was shown');
  };
  /** Resolves once `page` has been told that it owes nothing, and the way back, gone `by`, is no longer shown. */
  const forgiven = async (by: string): Promise<void> => {
    await stepped(
      async () => (await newsOf(page, 'owed')).at(-1)?.owed === null,
      `The tax was not forgiven by ${by}`,
    );
    await stepped(
      async () => isSo(page, `!(${OWED})`),
      'The way back never went',
    );
    say(`back by ${by}, for nothing`);
  };
  /** Shoots the tag of a tax owed and the price under it, on a stopped clock. */
  const shootOwed = async (what: string): Promise<void> => {
    await stepped(
      async () => isSo(page, priced(true)),
      'No price was shown with the tax in it',
    );
    await page.drawn(3);
    assert.ok(await isSo(page, `${OWED} && ${priced(true)}`));
    await shoot(what);
  };
  /**
   * Has the clock, stopped till now, go on, and shoots the tag of the tax then
   * taken for coming to `pose`, after `paid` others, and the price under it.
   */
  const shootTaken = async (
    what: string,
    pose: Pose,
    paid: number,
  ): Promise<void> => {
    const taken = async (): Promise<void> => {
      await hurry(worldNow(), 1);
      await taxedFor(page, pose, 1, paid);
      await once(async () => isSo(page, TAGGED), 'The tag was never shown');
    };
    // Looked for before it can come up: it goes by the machine's own clock.
    await Promise.all([held(page, TAGGED), taken()]);
    // The hand words its tag anew on the next frame.
    await once(
      async () => isSo(page, `${TAGGED} && ${priced(false)}`),
      'No price was shown by the tax, or one with a tax still in it',
    );
    await shoot(what);
  };
  /** Resolves once `page` has said where it is, and been answered if that is taxed. */
  const settled = async (): Promise<void> => {
    await page.drawn(5);
    await sleep(500);
  };
  /** Opens the page anew at `pose`, and resolves once a tax is owed for that. */
  const turnedUp = async (pose: Pose): Promise<void> => {
    await page.standAt(pose);
    await owing(1);
  };

  await page.standAt(HOME);
  await settled();
  assert.deepEqual(await taxes(page), [], 'the first place ever is free');

  // Stopped, so that the tax does not come and go while the page is still loading.
  await hurry(worldNow(), 0);
  await page.standAt(FAR);
  await noting(page, 'tagged', TAGGED);
  await hurry(worldNow(), 1);
  await taxedFor(page, FAR, 1, 0);
  await once(
    async () => isSo(page, 'window.tagged'),
    'The tax was never shown',
  );
  await once(async () => isSo(page, `!${TAGGED}`), 'The tag never went');

  await page.evaluate('window.isLeft = true; location.reload()', z.unknown());
  await sleep(1000);
  await once(
    async () =>
      isSo(
        page,
        `window.isLeft === undefined && document.readyState === 'complete'`,
      ),
    'The page never loaded again',
  );
  // It came back on the clock it was opened with, which stood still.
  await hurry(worldNow(), 1);
  await page.shown();
  await settled();
  assert.deepEqual(await taxes(page), [], 'loading the page again is free');

  // An address put into the open page, and the ways back from it.
  const home = await encodeAddress(planted, {
    hatch: null,
    fell: 1,
    at: HOME,
  });
  const goHome = async (): Promise<unknown> =>
    page.evaluate(`location.hash = '${home}'`, z.unknown());
  /** Whether the line that says the floor says that of `at`. */
  const isOn = async ({ n }: Pose): Promise<boolean> =>
    isSo(
      page,
      `[...document.querySelectorAll('p[aria-live]')].some(({ textContent }) => textContent.includes('${String(n)}'))`,
    );

  // Stopped, so that no slow machine takes all the time there is to go back.
  await hurry(worldNow(), 0);
  await goHome();
  await owing(1);
  await shootOwed('owed');
  await page.press('KeyB');
  await forgiven('the tag');
  await stepped(async () => isOn(FAR), 'The walk never went on where it was');

  await goHome();
  await owing(2);
  await page.evaluate('history.back()', z.unknown());
  await forgiven('the browser');
  assert.deepEqual(await taxes(page), [], 'going back is free');

  await goHome();
  await shootTaken('tag', HOME, 1);

  // A matchbox and the tax by one press, then the row of what there is to
  // strike, the clock stopped for the tax to be taken by presses alone.
  await hurry(worldNow(), 0);
  await turnedUp(SHOP);
  await stepped(async () => isSo(page, priced(true)), 'No price in the shop');
  await page.press('KeyE');
  await held(page, `${TAGGED} && ${BALANCE} !== undefined`);
  await taxedFor(page, SHOP, 1, 2);
  await page.press('Digit1');
  const isRowUp = `(${ROW} !== undefined)`;
  await held(page, isRowUp);
  assert.ok(await isSo(page, `${BALANCE}.bottom <= ${ROW}.top`));
  await shoot('taken-with-the-tax');

  // A match struck pays the tax too, so it has a tag of its own till then.
  await turnedUp({ ...HOME, yaw: HOME.yaw + Math.PI });
  await page.press('Digit1');
  await stepped(
    async () => isSo(page, `${saying('p', 'Lighting a match')} !== undefined`),
    'No tax was shown on a match',
  );
  await shoot('owed-with-a-match');
  await stepped(async () => isSo(page, `!${isRowUp}`), 'The row never went');
  await noting(page, 'rowed', isRowUp);
  await page.press('KeyB');
  await forgiven('the tag, a match in hand');
  await stepped(async () => isOn(SHOP), 'The walk never went on in the shop');
  await page.drawn(3);
  assert.ok(await isSo(page, '!window.rowed'), 'the row came back by itself');

  // The dialogs whose buttons take it: a room's offer, and the list of rooms in the menu.
  const isIn = async (within: string): Promise<void> =>
    stepped(
      async () =>
        isSo(page, `document.querySelector('${within}')?.${WITH_TAX} === true`),
      `No tax was shown in ${within}`,
    );
  await turnedUp(LOT);
  await page.press('KeyE');
  await isIn('[role=dialog]');
  await sleep(500);
  await shoot('owed-in-an-offer');
  await page.click('Buy');
  await held(page, `${BALANCE} !== undefined`);
  await shoot('bought-with-the-tax');
  await taxedFor(page, LOT, 1, 3);

  await turnedUp(HOME);
  await page.press('Escape');
  await page.click('Your rooms');
  await isIn(GO_THERE);
  await shoot('owed-in-the-menu');
  await page.evaluate(
    `document.querySelector('${GO_THERE}').click()`,
    z.unknown(),
  );
  await taxedFor(page, HOME, 1, 4);

  await page.phoned(true);
  await turnedUp(FAR);
  await shootOwed('owed-on-a-phone');
  await tappedBack(page);
  await forgiven('a tap');

  await turnedUp(FAR);
  await shootTaken('tag-on-a-phone', FAR, 5);
});
