/**
 * Plays a player turning up in places in the browser, against the cube's
 * Worker on this machine: by an address far from where they were, which is
 * taxed once it has waited, by loading the page again, which is not, and by an
 * address put into the open page, from which they go back by the tag, then by
 * the browser, neither of them taxed, and where they then stay; then on a
 * phone, where the tag is tapped. Both places are by a matchbox, whose price
 * is to be on the screen with the tax's.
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
  teleportTaxAfter,
} from '@/cube/entities/world';

import { framesIn, FROM, isSo, once } from './lib/rehearsal-cues';
import { newsOf } from './lib/rehearsal-heard';
import { eyeByBox, settingsOf } from './lib/rehearsal-places';
import { type PlayerPage, rehearsed } from './lib/rehearsal-rig';
import { SLOWLY } from './lib/rehearsal-stage';

import { phoned } from '@/cube/scripts/lib/cube-page';
import { say } from '@/kernel/scripts/lib/say';

const FRAMES = framesIn('tax');

/** A place by a matchbox on floor `n`. */
const placeOn = async (n: number): Promise<Pose> =>
  eyeByBox(await settingsOf(n, 40), n, 0);

const [HOME, FAR] = [await placeOn(20), await placeOn(30)];

/** What `page` has been told it paid for turning up, since it was last loaded. */
const taxes = async (page: PlayerPage): Promise<number[]> =>
  (await newsOf(page, 'taxed')).map(({ price }) => price);

/** Page source for the tag that says `what`, undefined where none does. */
const tagOf = (what: string): string =>
  `[...document.querySelectorAll('p')].find(({ textContent }) => textContent.startsWith('${what}'))`;

/** Page source for whether the tag of a tax that has been taken is up. */
const TAGGED = `(${tagOf('Teleportation tax')} !== undefined)`;

/** Page source for whether the price of the matchbox in reach is, no line told over the view covering it. */
const PRICED = `(() => {
  const tag = ${tagOf('Matchbox')};
  if (tag === undefined) return false;
  const { top, bottom } = tag.getBoundingClientRect();
  return [...document.querySelectorAll('output')].every((line) => {
    const { y, height } = line.getBoundingClientRect();
    return height === 0 || y >= bottom || y + height <= top;
  });
})()`;

/** Page source for the way back on the tag of a tax yet to be taken, undefined where none is. */
const WAY_BACK = `[...document.querySelectorAll('button')].find(({ textContent }) => textContent.startsWith('Go back'))`;

/** Page source for whether that tag is up. */
const OWED = `(${WAY_BACK} !== undefined)`;

/**
 * Has the page note by itself that the tag of a tax came up, as `window.tagged`:
 * it stays for seconds, which a slow machine takes between two questions.
 */
const NOTES_TAG = `(() => {
  const note = () => { window.tagged ||= ${TAGGED}; };
  note();
  new MutationObserver(note).observe(document.body, { childList: true, subtree: true });
})()`;

/** Stops the tag of a tax and what falls under it when both are up: a slow machine takes its picture long after. */
const HOLDS_TAG = `new Promise((done) => {
  const look = () => {
    const moving = document.getAnimations();
    const isUp = moving.some(({ effect }) =>
      effect.target.textContent.startsWith('Teleportation tax'));
    if (!isUp) return requestAnimationFrame(look);
    for (const each of moving) {
      each.pause();
      each.currentTime = 700;
    }
    done();
  };
  look();
})`;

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
  assert.equal(tax, teleportTaxAfter(paid));
  say(`taxed ${String(tax)} for floor ${String(n)}`);
}

/** Resolves once `page` has been told of a tax it owes, the `count`th it has, and shows the way back. */
async function owedOn(page: PlayerPage, count: number): Promise<void> {
  await once(
    async () => {
      const told = (await newsOf(page, 'owed')).map(
        ({ owed }) => owed !== null,
      );
      return told.at(-1) === true && told.filter(Boolean).length === count;
    },
    `Nothing was owed for the ${String(count)}. time`,
  );
  await once(async () => isSo(page, OWED), 'No way back was shown');
}

/** Resolves once `page` has been told that it owes nothing, and the way back, gone `by`, is no longer shown. */
async function forgiven(page: PlayerPage, by: string): Promise<void> {
  await once(
    async () => (await newsOf(page, 'owed')).at(-1)?.owed === null,
    `The tax was not forgiven by ${by}`,
  );
  await once(async () => isSo(page, `!(${OWED})`), 'The way back never went');
  say(`back by ${by}, for nothing`);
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

await rehearsed(async ({ hurry, player, worldNow }) => {
  await hurry(FROM, 1);
  const page = await player();
  const shoot = async (what: string): Promise<void> =>
    page.shoot(path.join(FRAMES, `${what}.jpg`));
  /** Shoots the tag of a tax owed, the clock stopped at it, and the price that is up with it. */
  const shootOwed = async (what: string): Promise<void> => {
    await once(async () => isSo(page, PRICED), 'No price was shown by the tax');
    await hurry(worldNow(), 0);
    await page.drawn(3);
    assert.ok(await isSo(page, `${OWED} && ${PRICED}`));
    await shoot(what);
    await hurry(worldNow(), SLOWLY);
  };
  /** Shoots the tag of a tax taken, held as it comes up, and the price that is up with it. */
  const shootTaken = async (what: string): Promise<void> => {
    await page.evaluate(HOLDS_TAG, z.unknown(), { awaitPromise: true });
    assert.ok(await isSo(page, `${TAGGED} && ${PRICED}`));
    await shoot(what);
  };
  /** Resolves once `page` has said where it is, and been answered if that is taxed. */
  const settled = async (): Promise<void> => {
    await page.drawn(5);
    await sleep(500);
  };

  await page.standAt(HOME);
  await settled();
  assert.deepEqual(await taxes(page), [], 'the first place ever is free');

  await page.standAt(FAR);
  await page.evaluate(NOTES_TAG, z.unknown());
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

  // Slowly, so that no slow machine takes all the time there is to go back.
  await hurry(worldNow(), SLOWLY);
  await goHome();
  await owedOn(page, 1);
  await shootOwed('owed');
  await page.press('KeyB');
  await forgiven(page, 'the tag');
  await once(async () => isOn(FAR), 'The walk never went on where it was');

  await goHome();
  await owedOn(page, 2);
  await page.evaluate('history.back()', z.unknown());
  await forgiven(page, 'the browser');
  assert.deepEqual(await taxes(page), [], 'going back is free');

  await hurry(worldNow(), 1);
  await goHome();
  await taxedFor(page, HOME, 1, 1);
  await shootTaken('tag');

  await phoned(page.send);
  await hurry(worldNow(), SLOWLY);
  await page.standAt(FAR);
  await owedOn(page, 1);
  await shootOwed('owed-on-a-phone');
  await tappedBack(page);
  await forgiven(page, 'a tap');

  await page.standAt(FAR);
  await owedOn(page, 1);
  await hurry(worldNow(), 1);
  await taxedFor(page, FAR, 1, 2);
  await shootTaken('tag-on-a-phone');
});
