/**
 * Plays, in the browser and against the cube's Worker on this machine, the two
 * things that keep a revenant off: whoever lit it buys a room and stands in it,
 * the revenant outside, on the room's camera too, then walks out at it with a
 * lit match, till that is out.
 * What `rehearse-cube.ts` says of the clock, the ports and the flags holds
 * here.
 *
 *   pnpm rehearse:refuge [--out <dir>] [--floor 20]
 */
import assert from 'node:assert/strict';
import { z } from 'zod';

import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { roomKey } from '@/cube/entities/world';

import { FROM, once, say } from './lib/rehearsal-cues';
import { beingSeenBy, newsOf } from './lib/rehearsal-heard';
import { eyeBy, eyeOn, forSaleOn, walkFrom } from './lib/rehearsal-places';
import { rehearsed } from './lib/rehearsal-rig';
import {
  FLOOR,
  isStandingBy,
  lit,
  minuteOn,
  onTo,
  stageOf,
} from './lib/rehearsal-stage';

import { inTurn } from '@/scene/scripts/lib/in-turn';

await rehearsed(async (rig) => {
  const { hurry, worldNow } = rig;
  const stage = stageOf(rig);
  const { shoot, until } = stage;
  await hurry(FROM, 1);
  const { page } = await lit(stage, 0, 2);

  // A room of their own, bought at its sign.
  const { room, sign } = await forSaleOn(FLOOR, 40);
  const key = roomKey(room);
  await page.standAt(eyeBy(room, [sign.at.u, 0.3, sign.at.v], 0.2));
  await shoot(page, 'for-sale');
  await page.press('KeyE');
  await page.click('Buy');
  await once(
    async () =>
      (await newsOf(page, 'entries')).some(({ entries }) =>
        entries.some((entry) => entry.about === 'room' && entry.room === key),
      ),
    'The room was never sold',
  );
  await hurry(worldNow(), 0);
  // Looking out by its one opening, with somebody else in the room beyond.
  const [, outside] = walkFrom(room, 1);
  assert.ok(outside !== undefined);
  const [east, south] = [
    Number(outside.x - room.x),
    Number(outside.y - room.y),
  ];
  await page.standAt(
    eyeOn(room, 0.5 - 0.2 * east, 0.5 - 0.2 * south, [
      0.5 + east,
      0.9 * EYE_HEIGHT,
      0.5 + south,
    ]),
  );
  const other = await rig.player();
  await other.standAt(
    eyeOn(
      outside,
      0.5 + 0.35 * east + 0.3 * south,
      0.5 + 0.35 * south + 0.3 * east,
      [0.5 - 0.5 * east, 0.2, 0.5 - 0.5 * south],
    ),
  );
  assert.ok(await onTo(rig, isStandingBy));
  await minuteOn(rig, [page, other]);
  await shoot(page, 'it-stands-outside');
  await shoot(other, 'it-stands-outside-seen-by-another');
  const seen = await beingSeenBy(page);
  assert.equal(seen?.pose.room, roomKey(outside));

  // What the camera over the room shows of it.
  await page.press('Escape');
  await page.click('Your rooms');
  await once(
    async () =>
      page.evaluate(
        `document.querySelector('section canvas[data-drawn]') !== null`,
        z.boolean(),
      ),
    'The camera showed nothing',
  );
  // The clock stands still for a frame shot, and the camera takes one so often.
  await until(worldNow() + 500);
  await shoot(page, 'it-stands-outside-on-camera');
  await page.click('Close');
  await page.press('Escape');

  // Up to it, and it does nothing.
  await page.hold('KeyW');
  await until(worldNow() + 1200);
  await page.release('KeyW');
  await until(worldNow() + 1000);
  await shoot(page, 'however-near-they-come');
  assert.equal((await beingSeenBy(page))?.being.state, 'hunting');

  // A match lit, and out at it.
  const isOffered = async (what: string) =>
    page.evaluate(`document.body.innerText.includes('${what}')`, z.boolean());
  await page.press('Digit1');
  await once(
    async () => isOffered('to light a match'),
    'No match was ever held up',
  );
  await page.press('Space');
  await once(
    async () => (await beingSeenBy(page))?.pose.u !== seen.pose.u,
    'It never backed off',
  );
  const struck = worldNow();
  await page.hold('KeyW');
  await inTurn([700, 2000, 3500, 5500], async (after) => {
    await until(struck + after);
    await shoot(page, `it-backs-off-${String(after)}`);
    await shoot(other, `it-backs-off-${String(after)}-seen-by-another`);
  });
  await page.release('KeyW');
  await other.leave();
  assert.deepEqual(await newsOf(page, 'death'), []);

  // The match out, a step at it sets it off. A frame counts for a tenth of a
  // second at most, so drawn this slowly the page's match outlasts the world's.
  await once(
    async () => !(await isOffered('to throw it away')),
    'The match never went out',
  );
  await until(struck + 11_500);
  await page.hold('KeyW');
  await once(
    async () => (await beingSeenBy(page))?.being.state === 'lunging',
    'It never lunged',
  );
  say(
    `it lunged ${((worldNow() - struck) / 1000).toFixed(1)} s after it backed off`,
  );
  await page.release('KeyW');
  await shoot(page, 'the-match-out');
});
