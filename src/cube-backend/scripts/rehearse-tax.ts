/**
 * Plays a player turning up in places in the browser, against the cube's
 * Worker on this machine: by an address far from where they were, which is
 * taxed once it has waited, by loading the page again, which is not, and by an
 * address put into the open page, from which they go back by the tag, then by
 * the browser, neither of them taxed, and where they then stay.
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
  arrivedOn,
  encodeAddress,
  planted,
  type Pose,
  teleportTaxAfter,
} from '@/cube/entities/world';

import { FROM, once, say } from './lib/rehearsal-cues';
import { newsOf } from './lib/rehearsal-heard';
import { type PlayerPage, rehearsed } from './lib/rehearsal-rig';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/tax'),
);

/** A place on floor `n`, far from any other floor's. */
const placeOn = (n: number): Pose => ({ ...arrivedOn(n), x: 40n, y: 40n });

const [HOME, FAR] = [placeOn(20), placeOn(30)];

/** What `page` has been told it paid for turning up, since it was last loaded. */
const taxes = async (page: PlayerPage): Promise<number[]> =>
  (await newsOf(page, 'taxed')).map(({ price }) => price);

/** Page source for whether the tag of a tax that has been taken is up. */
const TAGGED = `[...document.querySelectorAll('p')].some(({ textContent }) => textContent.startsWith('Teleportation tax'))`;

/** Page source for whether the tag of one yet to be taken is. */
const OWED = `[...document.querySelectorAll('button')].some(({ textContent }) => textContent.startsWith('Go back'))`;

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

/** Resolves once `page` has been told, for the `count`th time, that it is to pay, of which it has yet to be told that it is not. */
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
  await once(
    async () => page.evaluate(OWED, z.boolean()),
    'No way back was shown',
  );
}

/** Resolves once `page` has been told that it is to pay nothing, and is where it was. */
async function forgiven(page: PlayerPage, by: string): Promise<void> {
  await once(
    async () => (await newsOf(page, 'owed')).at(-1)?.owed === null,
    `The tax was not forgiven by ${by}`,
  );
  await once(
    async () => page.evaluate(`!(${OWED})`, z.boolean()),
    'The way back never went',
  );
  say(`back by ${by}, for nothing`);
}

await rehearsed(async ({ hurry, player }) => {
  await hurry(FROM, 1);
  const page = await player();
  const shoot = async (what: string): Promise<void> =>
    page.shoot(path.join(FRAMES, `${what}.jpg`));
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
  const answers = async (question: string): Promise<boolean> =>
    page.evaluate(question, z.boolean());
  await once(async () => answers('window.tagged'), 'The tax was never shown');
  await once(async () => answers(`!${TAGGED}`), 'The tag never went');

  await page.evaluate('window.isLeft = true; location.reload()', z.unknown());
  await sleep(1000);
  await once(
    async () =>
      answers(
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
    answers(
      `[...document.querySelectorAll('p[aria-live]')].some(({ textContent }) => textContent.includes('${String(n)}'))`,
    );

  await goHome();
  await owedOn(page, 1);
  await page.press('KeyB');
  await forgiven(page, 'the tag');
  await once(async () => isOn(FAR), 'The walk never went on where it was');

  await goHome();
  await owedOn(page, 2);
  await page.evaluate('history.back()', z.unknown());
  await forgiven(page, 'the browser');
  assert.deepEqual(await taxes(page), [], 'going back is free');

  await goHome();
  await taxedFor(page, HOME, 1, 1);
  await page.evaluate(HOLDS_TAG, z.unknown(), { awaitPromise: true });
  await shoot('tag');

  // Last, since a slow machine may take all the time there is to go back for it.
  await page.evaluate(
    `document.getAnimations().forEach((each) => each.play()); history.back()`,
    z.unknown(),
  );
  await owedOn(page, 4);
  await shoot('owed');
});
