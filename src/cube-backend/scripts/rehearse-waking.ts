/**
 * Plays how a player hears that something they drew has come alive, in the
 * browser, against the cube's Worker on this machine, in three scenes, each of
 * a player and a creature of their own:
 *
 * - `told`: the walk has nothing to say of it by day, says that it is about to
 *   wake once its drawing stirs, and that it is up once it is out. They follow
 *   that, for no tax, and are told where its hours are, which has its card.
 * - `pushed`: their browser is sent a push while the cube is open in it, and
 *   shows it. Its being clicked brings them there too.
 * - `linked`: the same with no cube open, so the push opens the cube by a link.
 *   Signed out, that leaves them at the start menu, where one signs in; signed
 *   in, it takes them there.
 *
 *   pnpm rehearse:waking                  # frames to tmp/cube/waking/
 *   pnpm rehearse:waking --scene told     # that one alone
 *   pnpm rehearse:waking --out <dir>      # frames there instead
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does. No push service
 * will have a headless browser, so the browser is handed the push, and says of
 * the click what the worker would: nothing here can click a notification.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { z } from 'zod';

import { CUBE_BACKEND } from '@/cube/shared/backend-protocol';
import {
  type Night,
  nightsFrom,
  restroomPace,
  roomAt,
} from '@/cube/entities/world';
import { CREATURES, type OfCreature } from '@/cube/features/creatures';
import { plantedSetting } from '@/cube/features/player';

import { framesIn, FROM, isSo, once, reads } from './lib/rehearsal-cues';
import { entriesOf } from './lib/rehearsal-heard';
import {
  addressOf,
  passes,
  pressed,
  shootingInto,
  taxed,
} from './lib/rehearsal-lines';
import { type PlayerPage, SITE } from './lib/rehearsal-page';
import { eyeOut } from './lib/rehearsal-places';
import { rehearsed, type Rig } from './lib/rehearsal-rig';
import { SLOWLY } from './lib/rehearsal-stage';

import { flag } from '@/kernel/scripts/lib/argv';
import { say } from '@/kernel/scripts/lib/say';
import { timesInTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = framesIn('waking');

/** Where whoever drew one stands when they hear of it: a room of floor 20, as good as any. */
const HOME = eyeOut(roomAt('20/3/3'));

/** Into what there is to see, in the world's milliseconds. */
const INTO = 20_000;

const shoot = shootingInto(FRAMES, 4);

/** The page that has the hours of the creature of this name on its card. */
const cardOf = (name: string): string => `/cube/creatures#${name}`;

/** A scene's own creature, and the player who is taken to have drawn it. */
type Cast = OfCreature & { page: PlayerPage };

/** The restroom `creature` climbs out in, by key, and its next night there, as the `page` of whoever is in the world has heard. */
async function nightOf(
  { worldNow }: Rig,
  { creature: { name }, page }: Cast,
): Promise<Night & { room: string }> {
  const hung = (await entriesOf(page)).find(
    (entry) => entry.about === 'drawing' && entry.creature === name,
  );
  assert.ok(hung?.about === 'drawing', `${name} hangs nowhere`);
  const { room } = hung;
  const at = roomAt(room);
  const pace = restroomPace(at, plantedSetting(at).grain);
  const [night] = nightsFrom(pace, { epochMs: worldNow() + INTO }, 1);
  assert.ok(night);
  return { ...night, room };
}

/** Has `act` take a player to their creature for nothing, and tell them there where its hours are. */
async function met(
  rig: Rig,
  { creature: { name }, page }: Cast,
  room: string,
  act: () => Promise<unknown>,
): Promise<void> {
  await taxed(rig, page, true, async () => {
    await act();
    // Till then the page has the room they left, and what it says there goes with it.
    await once(
      async () => (await addressOf(page)) === room,
      `They never turned up in ${room}`,
    );
    await passes(page, 'It keeps its own hours');
  });
  assert.ok(
    await isSo(
      page,
      `document.querySelector('output a[href="${cardOf(name)}"]') !== null`,
    ),
    'nothing leads to its hours',
  );
  assert.equal(
    await isSo(page, `document.body.innerText.includes('your own room')`),
    false,
    'it is taken for a room of theirs',
  );
}

async function told(rig: Rig, cast: Cast): Promise<void> {
  const { hurry, paced, wake } = rig;
  const {
    creature: { name },
    page,
  } = cast;
  await wake({ creature: name, account: page.id, isPushed: false });
  await page.standAt(HOME);
  const { room, stirsAt, outAt } = await nightOf(rig, cast);
  say(`${name}, in ${room}`);
  const isTold = `document.body.innerText.includes('Something you drew')`;
  assert.equal(await isSo(page, isTold), false, 'it is told of by day');

  await hurry(stirsAt + INTO, paced(SLOWLY));
  await passes(page, 'is about to wake up');
  await shoot('stirring', page);
  await hurry(outAt + INTO, paced(SLOWLY));
  await passes(page, 'is up and about');
  await shoot('out', page);

  await met(rig, cast, room, async () => pressed(page, 'up and about'));
  await shoot('met', page);
  await hurry(rig.worldNow(), paced(SLOWLY));
  await once(
    async () => isSo(page, `document.querySelector('output a') === null`),
    'The word of its hours never went',
  );
  assert.equal(await isSo(page, isTold), false, 'it is told of again');

  await page.send('Page.navigate', { url: `${SITE}${cardOf(name)}` });
  await once(
    async () => isSo(page, `document.getElementById('${name}') !== null`),
    'It has no card',
  );
  await page.leave();
}

const registrationsSchema = z.object({
  registrations: z
    .object({ registrationId: z.string(), scopeURL: z.string() })
    .array(),
});

/** Where the worker that shows a push is registered for. */
const SCOPE = '/cube';

const noticesSchema = z.object({ title: z.string(), body: z.string() }).array();

/** Hands the browser of `page` a push, as its service would, and answers with what it shows. */
async function handedPush(page: PlayerPage): Promise<unknown> {
  const registered = Promise.withResolvers<string>();
  page.on('ServiceWorker.workerRegistrationUpdated', (params) => {
    const { registrations } = registrationsSchema.parse(params);
    // The browser has workers of its own extensions' too.
    const own = registrations.find(
      ({ scopeURL }) => scopeURL === `${SITE}${SCOPE}`,
    );
    if (own !== undefined) registered.resolve(own.registrationId);
  });
  await page.letNotify();
  await page.send('ServiceWorker.enable');
  await page.evaluate(
    `navigator.serviceWorker
      .register('/cube-push.js?world=${encodeURIComponent(CUBE_BACKEND)}', { scope: '${SCOPE}' })
      .then(() => navigator.serviceWorker.ready)
      .then(() => null)`,
    z.null(),
    { awaitPromise: true },
  );
  const registrationId = await registered.promise;
  const shown = `navigator.serviceWorker.ready
    .then((worker) => worker.getNotifications())
    .then((all) => all.map(({ title, body }) => ({ title, body })))`;
  let last: z.infer<typeof noticesSchema> = [];
  // Asked what it shows, a browser can lose what it is only just putting up, so
  // each asking has a push before it, which takes the last one's place.
  await once(async () => {
    await page.send('ServiceWorker.deliverPushMessage', {
      origin: SITE,
      registrationId,
      data: '',
    });
    last = await page.evaluate(shown, noticesSchema, { awaitPromise: true });
    return last.length > 0;
  }, 'The browser showed nothing');
  return last;
}

/** Has a player's creature out at night, them having been shown a push about it, so that the walk says nothing of it; answers with the room. */
async function outFor(rig: Rig, cast: Cast): Promise<string> {
  const {
    creature: { name },
    page,
  } = cast;
  await rig.wake({ creature: name, account: page.id, isPushed: true });
  await page.standAt(HOME);
  const { room, outAt } = await nightOf(rig, cast);
  say(`${name}, in ${room}`);
  await rig.hurry(outAt + INTO, rig.paced(SLOWLY));
  return room;
}

async function pushed(rig: Rig, cast: Cast): Promise<void> {
  const { page } = cast;
  const room = await outFor(rig, cast);
  // A page that opens itself anew goes by the clock it was first given.
  await page.standAt(HOME);
  assert.deepEqual(await handedPush(page), [
    { title: 'The Cube', body: 'Something you drew is waking up.' },
  ]);
  await met(rig, cast, room, async () =>
    page.evaluate(
      `navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: 'woken' }))`,
      z.unknown(),
    ),
  );
  await shoot('clicked', page);
  await page.leave();
}

/**
 * Whether the start menu is up with the page's code behind it, as page source:
 * the static HTML has the menu too, and fades it in.
 */
const MENU_UP = `(() => {
  const play = [...document.querySelectorAll('button')].find(({ textContent }) => textContent === 'Play');
  const isLive = Object.keys(play ?? {}).some((key) => key.startsWith('__react'));
  return isLive && document.getAnimations().length === 0;
})()`;

async function linked(rig: Rig, cast: Cast): Promise<void> {
  const { page } = cast;
  const room = await outFor(rig, cast);
  await page.load('/cube#woken', true);
  await once(async () => isSo(page, MENU_UP), 'No start menu came up');
  await reads(page, 'Sign in to talk');
  assert.equal(await page.evaluate('location.hash', z.string()), '#woken');
  await page.shoot(path.join(FRAMES, 'signed-out.jpg'));
  await met(rig, cast, room, async () => page.open('/cube#woken'));
  await shoot('opened', page);
  await page.leave();
}

const SCENES = { told, pushed, linked };
const scene = z
  .enum(['told', 'pushed', 'linked'])
  .optional()
  .parse(flag('scene'));

await rehearsed(async (rig) => {
  await rig.hurry(FROM, rig.paced(SLOWLY));
  const plays = scene === undefined ? Object.values(SCENES) : [SCENES[scene]];
  await timesInTurn(plays.length, async (at) => {
    const [play, creature] = [plays[at], CREATURES[at]];
    assert.ok(play && creature, 'There are too few creatures');
    await play(rig, { creature, page: await rig.player() });
  });
});
