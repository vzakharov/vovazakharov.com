/**
 * Plays a cubon's whole way in the browser, against the cube's Worker on this
 * machine: the operator grants a player two, who hears of them, looks at what
 * they carry and at one of them, and copies a link to it; opens that link
 * themselves, to no effect; and then somebody not signed in does, turns up in a
 * restroom, signs in there, and has the cubon in their hands. They redeem it,
 * are taken nowhere, being there, and pin its sheet for nothing. The first
 * player hears that it is taken, redeems the other, and is brought to its
 * restroom, the tax waived. A link used up says so.
 *
 *   pnpm rehearse:cubon                 # frames to tmp/cube/cubon/
 *   pnpm rehearse:cubon --out <dir>     # frames there instead
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { z } from 'zod';

import { CUBE_BACKEND } from '@/cube/shared/backend-protocol';
import { maze, planted, roomAt, roomKey } from '@/cube/entities/world';
import { restroomOf } from '@/cube/features/cubons';

import { granted } from './lib/grant-cubon';
import { framesIn, FROM, isSo, once, reads } from './lib/rehearsal-cues';
import { entered, entriesOf, newsOf } from './lib/rehearsal-heard';
import { type PlayerPage, SECRET, SITE } from './lib/rehearsal-page';
import { eyeOut } from './lib/rehearsal-places';
import { rehearsed } from './lib/rehearsal-rig';
import { SLOWLY } from './lib/rehearsal-stage';
import { BODY, drawnOn, sheetIsUp } from './lib/rehearsal-strokes';

import { say } from '@/kernel/scripts/lib/say';

const FRAMES = framesIn('cubon');

/** Where the first player stands: a room of floor 20, as good as any. */
const HOME = roomAt('20/3/3');

/** Resolves once `page` says `line`, which goes by itself, and keeps it up till the page is next shot. */
const passes = async (page: PlayerPage, line: string): Promise<void> =>
  once(
    async () =>
      isSo(
        page,
        `(() => {
          if (!document.body.innerText.includes(${JSON.stringify(line)})) return false;
          for (const told of document.getAnimations()) {
            told.pause();
            told.currentTime = 3000;
          }
          return true;
        })()`,
      ),
    `Nothing said “${line}”`,
  );

/** Resolves once `page` has a cubon out, up in the hands. */
const isOut = async (page: PlayerPage): Promise<void> =>
  once(
    async () =>
      isSo(
        page,
        `[...document.querySelectorAll('dialog[open] button')].some(({ textContent }) => textContent === 'Redeem')`,
      ),
    'The cubon never came out',
  );

/** Keeps what `page` copies, a headless browser's clipboard being nobody's to read. */
const COPIED = `(() => {
  window.copied = null;
  navigator.clipboard.write = async ([item]) => {
    window.copied = await (await item.getType('text/plain')).text();
  };
})()`;

const shoot = async (what: string, by: PlayerPage): Promise<void> => {
  await by.drawn(2);
  await by.shoot(path.join(FRAMES, `${what}.jpg`));
  await by.evaluate(
    'for (const told of document.getAnimations()) told.play();',
    z.unknown(),
  );
};

const NOBODYS = (): boolean => false;

await rehearsed(async ({ hurry, player, worldNow }) => {
  await hurry(FROM, 1);
  const [giver, taker] = [await player(), await player()];
  const has = async (
    page: PlayerPage,
    cubons: number,
    sheets: number,
  ): Promise<void> =>
    entered(
      page,
      (entry) =>
        entry.about === 'player' &&
        (entry.cubons?.length ?? 0) === cubons &&
        (entry.hauntedSheets?.length ?? 0) === sheets,
      `Nobody has ${String(cubons)} cubons and ${String(sheets)} sheets`,
    );

  await giver.standAt(eyeOut(HOME));
  const { cubons } = await granted(
    CUBE_BACKEND,
    SECRET,
    { to: giver.id, count: '2', run: '1' },
    // The Worker judges a signature by the real clock, not the rehearsal's.
    new Date(),
  );
  await has(giver, 2, 0);
  await passes(giver, 'Somebody has sent you 2 cubons');
  await shoot('sent', giver);
  await giver.press('KeyI');
  await giver.click('Cubons 2');
  await shoot('carried', giver);
  await giver.press('KeyI');
  await giver.drawn(2);

  await giver.press('KeyC');
  await isOut(giver);
  await giver.drawn(10);
  await shoot('in-the-hands', giver);
  await giver.evaluate(COPIED, z.unknown());
  await giver.click('Share');
  await reads(giver, 'Link copied');
  await shoot('shared', giver);
  const link = await giver.evaluate('window.copied', z.string());
  assert.ok(link.startsWith(`${SITE}/cube#cubon=`), link);
  const claiming = link.slice(SITE.length);
  const shared = cubons.at(-1) ?? '';
  const kept = cubons.at(0) ?? '';
  await giver.press('KeyC');

  say('the giver opens it themselves');
  await giver.open(claiming);
  await passes(giver, 'already yours');
  await giver.shown();
  await shoot('ones-own-link', giver);

  say('somebody not signed in opens it');
  const [stall, other] = [shared, kept].map((cubon) =>
    restroomOf(maze(planted), cubon, NOBODYS),
  );
  assert.ok(stall && other);
  await taker.open(claiming, true);
  await passes(taker, 'Sign in, and it’s yours');
  await taker.shown();
  await shoot('offered', taker);
  await taker.press('KeyC');
  await once(
    async () =>
      isSo(taker, `document.querySelector('[role="dialog"]') !== null`),
    'Nothing to sign in at came up',
  );
  await shoot('signing-in', taker);

  // Google brings a player back to the page as they left it, signed in.
  const address = await taker.evaluate('location.hash', z.string());
  await taker.open(`/cube${address}`);
  // Told of at once, and gone by itself.
  await passes(giver, 'Somebody has taken your cubon');
  await shoot('gone', giver);
  await giver.leave();
  await has(taker, 1, 0);
  await isOut(taker);
  await taker.shown();
  await taker.drawn(10);
  await shoot('taken', taker);

  say(`redeemed in ${roomKey(stall)}, where they are`);
  await taker.click('Redeem');
  await has(taker, 0, 1);
  await reads(taker, 'A drawing, on your cubon');
  await taker.drawn(4);
  await shoot('at-the-wall', taker);
  await taker.press('KeyE');
  await reads(taker, 'free');
  await sheetIsUp(taker);
  await drawnOn(taker, BODY);
  await shoot('drawn', taker);
  await taker.evaluate(
    `[...document.querySelectorAll('dialog[open] button:enabled')].find(({ textContent }) => textContent.includes('for good')).click()`,
    z.unknown(),
  );
  await reads(taker, 'Before it goes up');
  await shoot('consent', taker);
  await taker.evaluate(
    `[...document.querySelectorAll('dialog[aria-labelledby="pin-consent"] button')].find(({ textContent }) => textContent.startsWith('Give it away')).click()`,
    z.unknown(),
  );
  await entered(
    taker,
    (entry) => entry.about === 'drawing' && entry.room === roomKey(stall),
    'The drawing was never pinned',
  );
  await taker.drawn(14);
  await shoot('pinned', taker);
  assert.ok(
    (await entriesOf(taker)).every(
      (entry) => entry.about !== 'player' || entry.balance >= 0,
    ),
    'a cubon’s drawing was paid for',
  );

  say(`the other is redeemed from afar, to ${roomKey(other)}`);
  await taker.leave();
  await giver.standAt(eyeOut(HOME));
  await giver.press('KeyC');
  await isOut(giver);
  await hurry(worldNow(), SLOWLY);
  await giver.click('Redeem');
  await once(
    async () =>
      (await newsOf(giver, 'owed')).some(({ owed }) => owed?.isWaived === true),
    'No tax was waived',
  );
  await giver.shown();
  await reads(giver, 'waived');
  await shoot('waived', giver);
  await giver.press('KeyJ');
  await sheetIsUp(giver);
  await shoot('its-sheet', giver);
  await hurry(worldNow(), 1);

  say('the link is used up');
  await giver.leave();
  await taker.open(claiming, true);
  await passes(taker, 'has taken this cubon already');
  await taker.shown();
  await shoot('used-up', taker);
});
