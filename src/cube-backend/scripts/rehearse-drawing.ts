/**
 * Plays a drawing's whole way to a restroom's wall in the browser, against the
 * cube's Worker on this machine: a player takes the pen they are given on floor
 * 2, another off a deep floor and two sheets of paper that blow about there,
 * draws on one where they stand with both inks, looks at what they carry, on a
 * phone as well, carries it to a restroom and pins it in a stall, by a button
 * that says the tax still owed for turning up there, and once they have agreed
 * to what they give up by it; then another player comes in, sees it hang, and sees it redrawn, hidden and shown again by the
 * operator's switch.
 *
 *   pnpm rehearse:drawing                 # frames to tmp/cube/drawing/
 *   pnpm rehearse:drawing --out <dir>     # frames there instead
 *   pnpm rehearse:drawing --floor 27      # the deep floor
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import {
  CUBE_BACKEND,
  type Drawing,
  type Hung,
} from '@/cube/shared/backend-protocol';
import {
  maze,
  planted,
  priceOf,
  restroomsFrom,
  roomKey,
  type Setting,
} from '@/cube/entities/world';
import {
  lyingIn,
  penLyingIn,
  pinSpotIn,
  welcomeIn,
} from '@/cube/features/decor';
import { sheetIn } from '@/cube/features/happenings';

import { framesIn, FROM, isSo, once } from './lib/rehearsal-cues';
import { entered, entriesOf, newsOf } from './lib/rehearsal-heard';
import { SECRET } from './lib/rehearsal-page';
import { eyeBy, eyeOn, nthIn, settingsOf } from './lib/rehearsal-places';
import { rehearsed } from './lib/rehearsal-rig';
import { SLOWLY } from './lib/rehearsal-stage';
import { BODY, drawnOn, FACE } from './lib/rehearsal-strokes';
import { tended } from './lib/tend-drawing';

import { flag } from '@/kernel/scripts/lib/argv';
import { say } from '@/kernel/scripts/lib/say';

const FRAMES = framesIn('drawing');
const DEEP_FLOOR = Number(flag('floor') ?? '20');

/** A floor with lab benches, the likeliest things to have a pen on them. */
const LAB_FLOOR = 17;

/** How far off, in room sides, a player stands from what they pick up: well within an arm's reach. */
const AT_HAND = 0.17;

/** The world's seconds at which the paper is looked for, and how long it is to lie still. */
const LOOKED = (FROM + 600_000) / 1000;
const STILL = 10;

const deep = await settingsOf(DEEP_FLOOR, 60);

const welcome = await welcomeIn(planted);
const penOf = (setting: Setting) =>
  penLyingIn(setting, lyingIn(setting, welcome), welcome);
const NOBODYS: ReadonlyMap<string, number> = new Map();
const given = welcome.pen;
const pen = nthIn(await settingsOf(LAB_FLOOR, 60), penOf, 0);
const [sheet, another] = [0, 1].map((nth) =>
  nthIn(
    deep,
    (setting) => {
      const [now, later] = [LOOKED, LOOKED + STILL].map((at) =>
        sheetIn(setting, DEEP_FLOOR, at, NOBODYS),
      );
      if (now === null || now === undefined) return null;
      return isDeepStrictEqual(now, later) ? now : null;
    },
    nth,
  ),
);
assert.ok(sheet && another);
const [restroom] = restroomsFrom(
  maze(planted),
  { n: DEEP_FLOOR, x: 0n, y: 0n },
  1,
);
assert.ok(restroom, `Floor ${String(DEEP_FLOOR)} has no restrooms`);
const inside = deep.find(
  ({ room }) => roomKey(room) === roomKey(restroom.room),
);
const spot = inside === undefined ? null : pinSpotIn(inside);
assert.ok(spot, 'The restroom has no place for a drawing');

/** An eye `away` from the place for a drawing, straight before it. */
const eyeAtSpot = (away: number) =>
  eyeOn(
    restroom.room,
    spot.at.u + spot.facing.u * away,
    spot.at.v + spot.facing.v * away,
    [spot.at.u, spot.hungAt, spot.at.v],
  );

await rehearsed(async ({ hurry, player, worldNow }) => {
  await hurry(FROM, 1);
  const page = await player();
  const shoot = async (what: string, by = page): Promise<void> =>
    by.shoot(path.join(FRAMES, `${what}.jpg`));
  const carrying = async (
    isSoOf: (held: { pens: number; sheets: number }) => boolean,
    missing: string,
  ): Promise<void> =>
    entered(
      page,
      (entry) =>
        entry.about === 'player' &&
        isSoOf({
          pens: entry.pens?.length ?? 0,
          sheets: entry.hauntedSheets?.length ?? 0,
        }),
      missing,
    );
  /** Resolves once the sheet is up in the player's hands, to be drawn on. */
  const sheetIsUp = async (): Promise<void> => {
    await once(
      async () =>
        isSo(
          page,
          `(() => {
            const ink = document.querySelector('dialog[open] canvas');
            return ink !== null && getComputedStyle(ink).visibility === 'visible';
          })()`,
        ),
      'The sheet never came up',
    );
    assert.ok(
      await isSo(
        page,
        `document.querySelector('dialog[class*="flat"]') === null`,
      ),
      'the sheet lies on a desk, with hands there to hold it',
    );
  };
  const sheetIsAway = async (): Promise<void> =>
    once(
      async () =>
        isSo(page, `document.querySelector('dialog[open] canvas') === null`),
      'The sheet never went away',
    );
  const reads = async (line: string): Promise<void> =>
    once(
      async () => isSo(page, `document.body.innerText.includes('${line}')`),
      `Nothing says “${line}”`,
    );

  // The gift, seen on its desk from the middle of the room, then taken.
  say(`the first pen: ${roomKey(given.room)}`);
  await page.standAt(eyeOn(given.room, 0.5, 0.5, given.at));
  await page.drawn(2);
  await shoot('the-first-pens-desk');
  await page.standAt(eyeBy(given.room, given.at, AT_HAND));
  await page.drawn(2);
  await shoot('the-first-pen');
  await page.press('KeyE');
  await carrying(({ pens }) => pens === 1, 'The first pen was never taken');
  assert.deepEqual(
    (await entriesOf(page)).filter(({ about }) => about === 'pen'),
    [],
    'the first pen is nobody else’s business',
  );

  await page.evaluate('void cube.giveCubles(5000)', z.unknown());
  say(`another: ${roomKey(pen.room)}`);
  await page.standAt(eyeBy(pen.room, pen.found.at, AT_HAND));
  await page.drawn(2);
  await shoot('another-pen');
  await page.press('KeyE');
  await carrying(({ pens }) => pens === 2, 'The other pen was never taken');

  say(`the paper: ${roomKey(sheet.room)}`);
  await hurry(LOOKED * 1000, 0);
  await page.standAt(eyeBy(sheet.room, sheet.found.at, AT_HAND));
  await page.drawn(2);
  await shoot('the-paper');
  await page.press('KeyE');
  await carrying(({ sheets }) => sheets === 1, 'The paper was never taken');
  // Off the floor, so that the line is of what is next.
  await reads('to draw');
  say(`more paper: ${roomKey(another.room)}`);
  await page.standAt(eyeBy(another.room, another.found.at, AT_HAND));
  await page.drawn(2);
  await page.press('KeyE');
  await carrying(({ sheets }) => sheets === 2, 'More was never taken');
  // Hands go by the clock as well, which stood still for the paper to.
  await hurry(worldNow(), 1);
  await page.drawn(9);
  await shoot('the-paper-taken');

  // Drawn on where it was found, the key bringing it out and putting it away.
  await page.press('KeyJ');
  await page.drawn(7);
  await shoot('the-sheet-coming');
  await sheetIsUp();
  /** Takes the `nth` of what the dialog's row `of` holds. */
  const choose = async (of: string, nth: number): Promise<void> => {
    await page.evaluate(
      `document.querySelectorAll('dialog[open] fieldset[aria-label="${of}"] input')[${String(nth)}].click()`,
      z.unknown(),
    );
  };
  await drawnOn(page, BODY);
  await choose('Your pens', 1);
  await drawnOn(page, FACE);
  // The blank one, which has parted from it, is out and away again.
  await choose('Your sheets', 1);
  await page.drawn(4);
  await shoot('one-for-another');
  await sheetIsUp();
  await page.drawn(2);
  await shoot('the-blank-one');
  await choose('Your sheets', 0);
  await page.drawn(2);
  await sheetIsUp();
  await shoot('drawn-where-it-was-found');
  assert.ok(
    await isSo(page, `!document.body.innerText.includes('for good')`),
    'nothing is pinned outside a restroom',
  );
  await page.click('Flip');
  await page.drawn(4);
  await shoot('turning');
  await page.drawn(12);
  await shoot('its-back');
  await page.click('Flip');
  await page.press('KeyJ');
  await sheetIsAway();

  await page.press('KeyI');
  await page.click('Drawing 4');
  await page.drawn(2);
  await shoot('carried');
  await page.press('KeyI');

  // The same on a phone, whose button stands in for the key.
  const sized = async (isPhone: boolean): Promise<void> => {
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: isPhone });
    await page.send('Emulation.setDeviceMetricsOverride', {
      ...(isPhone ? { width: 390, height: 780 } : { width: 800, height: 500 }),
      deviceScaleFactor: 1,
      mobile: isPhone,
    });
  };
  await sized(true);
  await page.standAt(eyeAtSpot(0.45));
  await page.drawn(2);
  await shoot('phone');
  await page.evaluate(
    `document.querySelector('button[aria-label^="Draw on"]').click()`,
    z.unknown(),
  );
  await sheetIsUp();
  await page.drawn(2);
  await shoot('phone-sheet');
  await sized(false);

  // In the stall, by the place for it, a press brings out the sheet with the
  // price under it. The tax for turning up there from the lab is neither shown
  // nor taken beside such a price: it waits on a clock that goes only while the
  // hands move, since reading what is agreed to outlasts even a slow one.
  await page.standAt(eyeBy(pen.room, pen.found.at, AT_HAND));
  await hurry(worldNow(), SLOWLY);
  await page.standAt(eyeAtSpot(0.2));
  await reads('to pin');
  await hurry(worldNow(), 0);
  await page.drawn(2);
  await shoot('the-place');
  await hurry(worldNow(), SLOWLY);
  await page.press('KeyE');
  await sheetIsUp();
  await hurry(worldNow(), 0);
  const pinning = `[...document.querySelectorAll('dialog[open] button')].find(({ textContent }) => textContent.includes('for good'))`;
  await once(
    async () =>
      isSo(page, `${pinning}?.textContent.includes('+ tax') === false`),
    'The button that pins never came up without a tax',
  );
  await page.drawn(2);
  await shoot('to-be-pinned');
  // Declined, the sheet stays in the hands; agreed to, it goes up.
  const answer = async (says: string): Promise<void> => {
    await page.evaluate(`${pinning}.click()`, z.unknown());
    await reads('Before it goes up');
    await shoot(`consent-${says.split(' ', 1).join('').toLowerCase()}`);
    await page.evaluate(
      `[...document.querySelectorAll('dialog[aria-labelledby="pin-consent"] button')].find(({ textContent }) => textContent.startsWith('${says}')).click()`,
      z.unknown(),
    );
  };
  await answer('Not yet');
  await page.drawn(2);
  assert.ok(
    await isSo(page, `document.querySelector('dialog[open] canvas') !== null`),
    'the sheet went with the question',
  );
  await answer('Give it away');
  // The hands take it to the wall, and the order goes out as they touch it.
  await hurry(worldNow(), SLOWLY);
  await once(
    async () => (await newsOf(page, 'owed')).at(-1)?.owed === null,
    'Pinning never had the tax let go of',
  );
  assert.deepEqual(await newsOf(page, 'taxed'), []);
  await hurry(worldNow(), 1);
  await sheetIsAway();
  await page.drawn(4);
  await shoot('pinning');
  const pinned = roomKey(restroom.room);
  await entered(
    page,
    (entry) =>
      entry.about === 'drawing' &&
      entry.room === pinned &&
      entry.reserved === priceOf('drawing', DEEP_FLOOR),
    'The drawing was never pinned',
  );
  await carrying(
    ({ pens, sheets }) => pens === 2 && sheets === 1,
    'The sheet never left the pocket',
  );
  say(`pinned in ${pinned}`);
  await page.drawn(12);
  await shoot('pinned');
  await page.press('KeyI');
  await reads('Held back');
  await shoot('held-back');

  // Out of the pocket for a look.
  await page.click('Drawing 3');
  await page.click('View');
  await page.drawn(8);
  await shoot('a-pen-looked-at');
  await page.drawn(6);
  await shoot('its-cap-off');

  // Out of the stall, so as not to stand before it.
  await page.standAt(eyeBy(sheet.room, sheet.found.at, AT_HAND));
  const other = await player();
  await other.standAt(eyeAtSpot(0.42));
  await other.drawn(8);
  await shoot('seen-by-another', other);

  // What the operator's switch does to it, before the eyes of whoever is there.
  const tends = async (
    ask: string,
    isDone: (entry: Hung) => boolean,
    strokes?: string,
  ): Promise<void> => {
    // The Worker judges a signature by the real clock, not the rehearsal's.
    await tended(
      CUBE_BACKEND,
      SECRET,
      { room: pinned, ask, strokes },
      new Date(),
    );
    await entered(
      other,
      (entry) => entry.about === 'drawing' && isDone(entry),
      `Nobody heard of “${ask}”`,
    );
    await other.drawn(8);
    await shoot(ask, other);
  };
  const cross: Drawing = [
    [100, 100, 600, 900],
    [600, 100, 100, 900],
  ].map((points) => ({ ...pick(given, 'kind', 'ink'), points }));
  await tends(
    'redraw',
    ({ redrawn }) => redrawn !== undefined,
    JSON.stringify(cross),
  );
  await tends('hide', ({ fate }) => fate === 'hidden');
  await tends('let-be', ({ fate }) => fate === undefined);
});
