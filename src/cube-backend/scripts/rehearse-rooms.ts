/**
 * Plays a player going between their rooms in the browser, against the cube's
 * Worker on this machine: they buy one on floor 2, one on 7 and two that
 * adjoin on 20, open the list of them over the walk, watch the picture beside
 * it, go to one for the tax on it and, with nothing left, to the next for
 * free, and find themselves there again after a reload; then the list from the
 * menu before a walk, in stillness and with no WebGPU.
 *
 *   pnpm rehearse:rooms                 # frames to tmp/cube/rooms/
 *   pnpm rehearse:rooms --out <dir>     # frames there instead
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { themeOf } from '@/cube/entities/theme';
import {
  priceOf,
  roomKey,
  type Setting,
  type Signed,
  taxOf,
} from '@/cube/entities/world';
import { mannequinFeet, mannequinIn } from '@/cube/features/happenings';

import { framesIn, FROM, isSo, keptUp, once } from './lib/rehearsal-cues';
import { entriesOf, sold } from './lib/rehearsal-heard';
import type { PlayerPage } from './lib/rehearsal-page';
import {
  eyeBySign,
  eyeOut,
  forSaleAmong,
  moreBeside,
  settingsOf,
} from './lib/rehearsal-places';
import { rehearsed } from './lib/rehearsal-rig';

import { PHONE } from '@/cube/scripts/lib/cube-page';
import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = framesIn('rooms');

/** What a trip to a room of one’s own costs. */
const TAX = taxOf({ on: 'teleportation' });

/** When the list is opened over the walk. */
const LISTED = FROM + 300_000;

/** Whether a mannequin stands in `setting` while the list is open, where a picture of the room shows it. */
function isStaffed(setting: Setting): boolean {
  const { room } = setting;
  const { yaw } = eyeOut(room);
  return [0, 45, 90].every((after) => {
    const plan = mannequinIn(setting, room.n, LISTED / 1000 + after, new Map());
    if (plan === null) return false;
    const [u, , v] = mannequinFeet(setting, plan.chance);
    const aside = Math.atan2(v - 0.5, u - 0.5) - yaw;
    return Math.cos(aside) > 0.6 && Math.hypot(u - 0.5, v - 0.5) > 0.25;
  });
}

/** A room for sale on floor `n`, one with a mannequin in its picture where there is one. */
async function lotOn(n: number, across: number): Promise<Signed> {
  const settings = await settingsOf(n, across);
  const lots = await forSaleAmong(settings.map(({ room }) => room));
  const settingIn = new Map(
    settings.map((setting) => [roomKey(setting.room), setting]),
  );
  const staffed = lots.find(({ room }) => {
    const setting = settingIn.get(roomKey(room));
    return setting !== undefined && isStaffed(setting);
  });
  const lot = staffed ?? lots[0];
  if (lot === undefined) throw new Error(`Nothing is for sale on floor ${n}`);
  say(
    `${roomKey(lot.room)} in ${themeOf(n).name}, ${staffed === undefined ? 'without' : 'with'} a mannequin`,
  );
  return lot;
}

/** What `page` was last told it holds. */
async function balanceOf(page: PlayerPage): Promise<number> {
  const purse = (await entriesOf(page)).findLast(
    ({ about }) => about === 'player',
  );
  assert.ok(purse?.about === 'player');
  return purse.balance;
}

/** Counts in `window.gpu` the devices a page opens from now on, the bytes of their buffers and the frames sent to them. */
const COUNTS_GPU = `(() => {
  window.gpu = { opened: 0, ended: 0, bytes: 0, sent: 0 };
  const { gpu } = window;
  const counted = (proto, name, count) => {
    const was = proto[name];
    proto[name] = function (...given) {
      count(...given);
      return was.apply(this, given);
    };
  };
  counted(GPUAdapter.prototype, 'requestDevice', () => { gpu.opened += 1; });
  counted(GPUDevice.prototype, 'destroy', () => { gpu.ended += 1; });
  counted(GPUDevice.prototype, 'createBuffer', ({ size }) => { gpu.bytes += size; });
  counted(CanvasRenderingContext2D.prototype, 'drawImage', () => { gpu.sent += 1; });
})()`;
const gpuCountedSchema = z.object({
  opened: z.number(),
  ended: z.number(),
  bytes: z.number(),
  sent: z.number(),
});

/** The page's frames a second over `ms`. */
const pace = async (page: PlayerPage, ms = 8000): Promise<number> =>
  page.evaluate(
    `new Promise((done) => {
      const from = Date.now();
      let frames = 0;
      const tick = () => {
        frames += 1;
        const ran = Date.now() - from;
        if (ran < ${String(ms)}) requestAnimationFrame(tick);
        else done((1000 * frames) / ran);
      };
      requestAnimationFrame(tick);
    })`,
    z.number(),
    { awaitPromise: true },
  );

/** Resolves once no dialog is open. */
const gone = async (page: PlayerPage): Promise<void> =>
  once(
    async () => isSo(page, `document.querySelector('dialog li') === null`),
    'The list never closed',
  );

/** Closes the list, and waits for it to be gone. */
async function unlisted(page: PlayerPage): Promise<void> {
  await page.click('Close');
  await gone(page);
}

/** Opens the list from the menu, and waits for `count` stills and the live picture. */
async function listed(page: PlayerPage, count: number): Promise<void> {
  await page.click('Your rooms');
  await once(
    async () =>
      isSo(
        page,
        `document.querySelectorAll('li canvas[data-drawn]').length === ${String(count)} &&
          document.querySelector('section canvas[data-drawn]') !== null`,
      ),
    `${String(count)} pictures were never drawn`,
  );
}

/** The button that goes to the room picked out, page source. */
const GO_THERE = `document.querySelector('section button')`;

/** Picks out the room of floor `n`, and holds the words of its button to `way`. */
async function pickedOut(
  page: PlayerPage,
  n: number,
  way: RegExp,
): Promise<void> {
  await page.evaluate(
    String.raw`[...document.querySelectorAll('dialog[open] li button')]
      .find(({ textContent }) => /Floor ${String(n)}(?!\d)/.test(textContent))
      .click()`,
    z.unknown(),
  );
  await once(
    async () =>
      isSo(
        page,
        `document.querySelector('section')?.textContent.includes('Floor ${String(n)}Go') === true`,
      ),
    `The room of floor ${String(n)} was never picked out`,
  );
  assert.match(await page.evaluate(`${GO_THERE}.textContent`, z.string()), way);
}

<<<<<<< HEAD
/** Goes to the room picked out. */
const pressed = async (page: PlayerPage): Promise<unknown> =>
  page.evaluate(`${GO_THERE}.click()`, z.unknown());
=======
/** Page source for whether a line that comes and goes by itself has `what` in it. */
const passing = (what: string): string =>
  `[...document.querySelectorAll('output')].some(({ textContent }) => textContent.includes('${what}'))`;
>>>>>>> origin/main

/** Two rooms for sale on floor `n` one after the other, the second beside the first. */
async function pairOn(n: number, across: number): Promise<[Signed, Signed]> {
  const settings = await settingsOf(n, across);
  const singles = await forSaleAmong(settings.map(({ room }) => room));
  const pairs = await Promise.all(
    singles.map(async (lot): Promise<[Signed, Signed] | null> => {
      const more = await moreBeside(lot);
      return more === null ? null : [lot, more];
    }),
  );
  const pair = pairs.find((found) => found !== null);
  if (pair === undefined) throw new Error(`No two adjoin on floor ${n}`);
  return pair;
}

const lots = await Promise.all([lotOn(2, 2), lotOn(7, 20)]);
const [dear, middling] = lots;
const pair = await pairOn(20, 40);
/** How many entries the list has: rooms that adjoin are one. */
const LISTS = lots.length + 1;

await rehearsed(async ({ hurry, player }) => {
  await hurry(FROM, 1);
  const page = await player();
  /** Room for a list of three to be seen whole, on a phone where told so, `pixelRatio` pixels to a pixel. */
  const sized = async (pixelRatio: number, onPhone = false): Promise<void> => {
    await page.sized({
      ...(onPhone ? PHONE : { width: 1100, height: 520 }),
      pixelRatio,
    });
  };
  await sized(1);
  const shoot = async (what: string): Promise<void> =>
    page.shoot(path.join(FRAMES, `${what}.jpg`));
  /** Resolves once the world has given them, and fails where it refuses. */
  const given = async (count: number): Promise<void> => {
    await page.evaluate(`cube.giveCubles(${String(count)})`, z.number(), {
      awaitPromise: true,
    });
  };
  const standsOn = async (n: number): Promise<void> => {
    await gone(page);
    await once(
      async () =>
        isSo(
          page,
          `[...document.querySelectorAll('p')].some(({ textContent }) => textContent === 'Floor ${String(n)}')`,
        ),
      `Never on floor ${String(n)}`,
    );
    await page.shown();
    await page.drawn(4);
  };

  await inTurn([...lots, ...pair], async (lot) => {
    const { room } = lot;
    await page.standAt(eyeBySign(lot));
    // To the cuble, the day's gift first, so that one tax is all they have later.
    const short = priceOf('room', room.n) - (await balanceOf(page));
    if (short > 0) await given(short);
    await page.drawn(3);
    await page.press('KeyE');
    await page.click('Buy');
    await sold(page, roomKey(room));
    say(`bought ${roomKey(room)}`);
    await page.press('Escape');
    await once(
      async () =>
        isSo(page, `document.querySelector('[role=dialog]') === null`),
      'The offer never closed',
    );
    // A look about, for the map of each room to have something on it.
    const out = eyeOut(room);
    await inTurn([out, { ...out, yaw: out.yaw + Math.PI }], async (pose) => {
      await page.standAt(pose);
      await page.drawn(3);
    });
  });

  // The list over a walk: what it costs, and what it leaves behind.
  await given(TAX);
  await hurry(LISTED, 1);
  await sleep(500);
  await page.press('Escape');
  await page.evaluate(COUNTS_GPU, z.unknown());
  const menu = await pace(page);
  await listed(page, LISTS);
  await sized(2);
  await page.drawn(2);
  await shoot('list');
  await sized(2, true);
  await page.drawn(2);
  await shoot('list-phone');
  await sized(1);
  const counted = async () => page.evaluate('window.gpu', gpuCountedSchema);
  const before = await counted();
  assert.ok(
    await isSo(
      page,
      `[...document.querySelectorAll('dialog li')].filter(({ textContent }) => textContent.includes('2 rooms')).length === 1`,
    ),
    'Two rooms that adjoin are one entry',
  );
  const list = await pace(page);
  const { opened, ended, bytes, sent } = await counted();
  say(
    `${menu.toFixed(1)} frames a second under the menu, ${list.toFixed(1)} under the list, ` +
      `${String(sent - before.sent)} pictures drawn in 8 s, ${(bytes / 2 ** 20).toFixed(1)} MB of buffers`,
  );
  // React mounts everything twice on the dev server, and closes the first at once.
  assert.equal(opened - ended, 1, 'one device for all the pictures');
  await shoot('list-later');
  await unlisted(page);
  await once(
    async () => (await counted()).ended === opened,
    'The list left its device open',
  );

  // A trip for all they have, and one for free.
  await listed(page, LISTS);
  const had = await balanceOf(page);
<<<<<<< HEAD
  await pickedOut(page, dear.room.n, /^Go there for .*\d/);
  await pressed(page);
  await once(
    async () => (await balanceOf(page)) === had - TAX,
    'The tax was never taken',
  );
=======
  await pressed(page, dear.room.n);
  await Promise.all([
    keptUp(page, `${passing('your own room')} && ${passing('−')}`),
    once(
      async () => (await balanceOf(page)) === had - TAX,
      'The tax was never taken',
    ),
  ]);
>>>>>>> origin/main
  say(`went to ${roomKey(dear.room)} for ${String(TAX)}`);
  await standsOn(dear.room.n);
  await shoot('arrived');
  await page.press('Escape');
  await listed(page, LISTS);
  await pickedOut(page, middling.room.n, /^Go there for free$/);
  await shoot('here-and-broke');
  await pressed(page);
  await standsOn(middling.room.n);
  assert.equal(await balanceOf(page), had - TAX, 'the next was free');

  await page.evaluate('location.reload()', z.unknown());
  await sleep(1000);
  await standsOn(middling.room.n);
  await shoot('reloaded');

  // From the menu before a walk, for a player who asks for stillness.
  await page.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  await page.evaluate(`location.href = '/cube'`, z.unknown());
  await sleep(1000);
  await listed(page, LISTS);
  // For the portals near each room, which settle what stands in it.
  await sleep(5000);
  await page.evaluate(COUNTS_GPU, z.unknown());
  await sleep(3000);
  const { sent: drawn } = await counted();
  assert.ok(drawn <= 8, `the one that lives is drawn once a second: ${drawn}`);
  await shoot('before-a-walk');
  await unlisted(page);
  await page.evaluate('delete Navigator.prototype.gpu', z.unknown());
  await page.click('Your rooms');
  await once(
    async () =>
      isSo(
        page,
        `document.querySelectorAll('dialog[open] li').length === ${String(LISTS)} && document.querySelector('dialog canvas') === null`,
      ),
    'A browser with no WebGPU is promised pictures',
  );
  // Nothing draws there, so there is nothing to wait for.
  await page.caught(path.join(FRAMES, 'no-webgpu.jpg'));
});
