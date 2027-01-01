/**
 * Plays a cubon's whole way in the browser, against the cube's Worker on this
 * machine, in three scenes:
 *
 * - `passed`: the operator grants a player two, who hears of them, looks at
 *   what they carry and at one of them, copies a link to it, and marks it as
 *   shared, so that the key brings out the other; opens that link themselves, to
 *   no effect; and then somebody not signed in does, turns up in
 *   a restroom, signs in there, and has the cubon in their hands, the first
 *   player hearing that it is taken. They redeem it, are taken nowhere, being
 *   there, and the first player hears of that too, and follows it there, for the
 *   usual tax. They pin its sheet for nothing. The link, used up, says so on the
 *   shore, where whoever has never been in the cube wakes.
 * - `redeemed`: a player granted one redeems it, and is brought to its restroom,
 *   the tax waived. They draw on its sheet, put that away, and hold up another
 *   cubon, with nothing of the sheet over it.
 * - `tapped`: a player on a phone is granted one, and taps the line that says so.
 *
 *   pnpm rehearse:cubon                     # frames to tmp/cube/cubon/
 *   pnpm rehearse:cubon --scene redeemed    # that one alone
 *   pnpm rehearse:cubon --out <dir>         # frames there instead
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { z } from 'zod';

import { CUBE_BACKEND } from '@/cube/shared/backend-protocol';
import {
  decodeAddress,
  maze,
  planted,
  roomAt,
  roomKey,
} from '@/cube/entities/world';
import { restroomOf } from '@/cube/features/cubons';

import { granted } from './lib/grant-cubon';
import { framesIn, FROM, isSo, once, reads } from './lib/rehearsal-cues';
import { entered, entriesOf, newsOf } from './lib/rehearsal-heard';
import { type PlayerPage, SECRET, SITE } from './lib/rehearsal-page';
import { eyeOut } from './lib/rehearsal-places';
import { rehearsed, type Rig } from './lib/rehearsal-rig';
import { SLOWLY } from './lib/rehearsal-stage';
import {
  answersPinning,
  BODY,
  drawnOn,
  sheetIsUp,
} from './lib/rehearsal-strokes';

import { phoned } from '@/cube/scripts/lib/cube-page';
import { flag } from '@/kernel/scripts/lib/argv';
import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = framesIn('cubon');

/** Where whoever is granted a cubon stands: a room of floor 20, as good as any. */
const HOME = roomAt('20/3/3');

/** The key of the room `page`'s address is of, null while it has none. */
async function addressOf(page: PlayerPage): Promise<string | null> {
  const hash = await page.evaluate('location.hash', z.string());
  const address = await decodeAddress(planted, hash.slice(1));
  return address && roomKey(address.at);
}

/** Clicks the line of `page`'s that says `words`. */
const pressed = async (page: PlayerPage, words: string): Promise<unknown> =>
  page.evaluate(
    `[...document.querySelectorAll('button')].find(({ textContent }) => textContent.includes(${JSON.stringify(words)})).click()`,
    z.unknown(),
  );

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

/** The button that redeems the cubon in the hands, as page source; undefined there while none is out. */
const REDEEM_BUTTON = `[...document.querySelectorAll('dialog[open] button')].find(({ textContent }) => textContent === 'Redeem')`;

/** Resolves once `page` has a cubon out, up in the hands. */
const isOut = async (page: PlayerPage): Promise<void> =>
  once(
    async () => isSo(page, `${REDEEM_BUTTON} !== undefined`),
    'The cubon never came out',
  );

/** Whether a click in the middle of `REDEEM_BUTTON`, in `page`, is that button's. */
const isInReach = async (page: PlayerPage): Promise<boolean> =>
  isSo(
    page,
    `(() => {
      const button = ${REDEEM_BUTTON};
      const { x, y, width, height } = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    })()`,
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

/** Shoots the two cubons of `by`'s player among what they carry. */
const shootCarried = async (what: string, by: PlayerPage): Promise<void> => {
  await by.press('KeyI');
  await by.click('Cubons 2');
  await shoot(what, by);
  await by.press('KeyI');
  await by.drawn(2);
};

const NOBODYS = (): boolean => false;

/** Resolves once `page` has so many cubons, and so many haunted sheets. */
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

/** Grants `page`'s player, who has none and so many haunted `sheets`, `count` cubons, as the operator's `run`. */
const grant = async (
  page: PlayerPage,
  run: string,
  count: number,
  sheets = 0,
): Promise<readonly string[]> => {
  const { cubons } = await granted(
    CUBE_BACKEND,
    SECRET,
    { to: page.id, count: String(count), run },
    // The Worker judges a signature by the real clock, not the rehearsal's.
    new Date(),
  );
  await has(page, count, sheets);
  return cubons;
};

/**
 * Has `act` take `page` somewhere, and resolves once the world wants a tax for
 * it, waived or not, and the page has drawn where they are. The tag is up for
 * so long by the world's clock, which stands from then on.
 */
async function taxed(
  { hurry, worldNow }: Rig,
  page: PlayerPage,
  isWaived: boolean,
  act: () => Promise<unknown>,
): Promise<void> {
  await act();
  await once(
    async () => {
      const owed = (await newsOf(page, 'owed')).at(-1)?.owed ?? null;
      return owed !== null && (owed.isWaived ?? false) === isWaived;
    },
    `No tax was ${isWaived ? 'waived' : 'owed'}`,
  );
  await hurry(worldNow(), 0);
  await page.shown();
}

async function passed(rig: Rig): Promise<void> {
  const { hurry, paced, player, worldNow } = rig;
  const [giver, taker] = [await player(), await player()];
  await giver.standAt(eyeOut(HOME));
  const cubons = await grant(giver, '1', 2);
  await passes(giver, 'Somebody has sent you 2 cubons');
  await shoot('sent', giver);
  await shootCarried('carried', giver);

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

  say('and marks it as shared');
  await giver.evaluate(
    `document.querySelector('dialog[open] input[type="checkbox"]').click()`,
    z.unknown(),
  );
  await reads(giver, 'Kept for whoever you sent it to');
  await entered(
    giver,
    (entry) =>
      entry.about === 'player' &&
      entry.cubons?.at(-1)?.isShared === true &&
      entry.cubons.at(0)?.isShared === undefined,
    'The cubon was never marked',
  );
  assert.ok(await isSo(giver, `${REDEEM_BUTTON}.disabled`));
  await shoot('marked', giver);
  await giver.press('KeyC');
  await shootCarried('one-marked', giver);
  await giver.press('KeyC');
  await isOut(giver);
  assert.ok(await isSo(giver, `!${REDEEM_BUTTON}.disabled`));
  await giver.press('KeyC');

  say('the giver opens the link themselves');
  await giver.open(claiming);
  await passes(giver, 'already yours');
  await giver.shown();
  await shoot('ones-own-link', giver);

  say('somebody not signed in opens it');
  const stall = restroomOf(maze(planted), shared, NOBODYS);
  await taker.open(claiming, true);
  await passes(taker, 'to use it');
  await taker.shown();
  await shoot('offered', taker);
  await pressed(taker, 'sent you a cubon');
  await once(
    async () =>
      isSo(taker, `document.querySelector('[role="dialog"]') !== null`),
    'Nothing to sign in at came up',
  );
  await shoot('signing-in', taker);

  // Google brings a player back to the page as they left it, signed in.
  const address = await taker.evaluate('location.hash', z.string());
  // Each line is told of at once and gone by itself, which may be before the taker's page is through.
  await Promise.all([
    taker.open(`/cube${address}`),
    passes(giver, 'Somebody has taken your cubon'),
  ]);
  await shoot('gone', giver);
  await has(taker, 1, 0);
  await isOut(taker);
  await taker.shown();
  await taker.drawn(10);
  await shoot('taken', taker);

  say(`redeemed in ${roomKey(stall)}, where they are`);
  await Promise.all([
    taker.click('Redeem'),
    passes(giver, 'Somebody has redeemed your cubon'),
  ]);
  await has(taker, 0, 1);

  say('its giver goes to see');
  await shoot('redeemed', giver);
  await taxed(rig, giver, false, async () =>
    pressed(giver, 'redeemed your cubon'),
  );
  assert.equal(await addressOf(giver), roomKey(stall));
  await reads(giver, 'Go back');
  await shoot('followed', giver);
  await hurry(worldNow(), paced(SLOWLY));
  await giver.leave();

  await reads(taker, 'A drawing, on your cubon');
  await taker.drawn(4);
  await shoot('at-the-wall', taker);
  await taker.press('KeyE');
  await reads(taker, 'free');
  await sheetIsUp(taker);
  await drawnOn(taker, BODY);
  await shoot('drawn', taker);
  await answersPinning(taker, 'Agree', async () => shoot('consent', taker));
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

  say('the link is used up');
  await taker.open(claiming, true);
  await passes(taker, 'has taken this cubon already');
  await taker.shown();
  await shoot('used-up', taker);
  await taker.leave();
}

async function redeemed(rig: Rig): Promise<void> {
  const { hurry, paced, player, worldNow } = rig;
  const page = await player();
  await page.standAt(eyeOut(HOME));
  const [cubon] = await grant(page, '2', 1);
  assert.ok(cubon !== undefined);
  await page.press('KeyC');
  await isOut(page);

  const stall = restroomOf(maze(planted), cubon, NOBODYS);
  say(`redeemed from afar, to ${roomKey(stall)}`);
  await taxed(rig, page, true, async () => page.click('Redeem'));
  // As it is stamped, in capitals.
  await reads(page, 'WAIVED');
  await shoot('waived', page);
  await hurry(worldNow(), paced(SLOWLY));
  await page.press('KeyJ');
  await sheetIsUp(page);
  await shoot('its-sheet', page);

  say('another is held up once its sheet is put away');
  await drawnOn(page, BODY);
  await page.press('KeyJ');
  await page.drawn(10);
  await grant(page, '4', 1, 1);
  await page.press('KeyC');
  await isOut(page);
  await page.drawn(20);
  await shoot('over-no-sheet', page);
  assert.ok(await isInReach(page), 'Something lies over the cubon');
  await page.leave();
}

async function tapped({ player }: Rig): Promise<void> {
  const page = await player();
  await phoned(page.send);
  await page.standAt(eyeOut(HOME));
  await grant(page, '3', 1);
  await passes(page, 'Somebody has sent you a cubon');
  await shoot('sent-to-a-phone', page);
  await pressed(page, 'sent you a cubon');
  await isOut(page);
  await page.drawn(10);
  await shoot('in-the-hands-of-a-phone', page);
  await page.leave();
}

const SCENES = { passed, redeemed, tapped };
const scene = z
  .enum(['passed', 'redeemed', 'tapped'])
  .optional()
  .parse(flag('scene'));

await rehearsed(async (rig) => {
  // A page gives a silent connection up by this clock. Were a frame to outlast
  // that, no connection would live to hear where the player stands, and whatever
  // they pinned would be too far from them.
  await rig.hurry(FROM, rig.paced(SLOWLY));
  await inTurn(
    scene === undefined ? Object.values(SCENES) : [SCENES[scene]],
    async (play) => play(rig),
  );
});
